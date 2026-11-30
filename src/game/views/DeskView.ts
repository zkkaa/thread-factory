import { GameObjects, Scene } from 'phaser';
import {
  DESK_ART,
  ROAD_STRAIGHT,
  scaledSignalBox,
} from '../assetManifest';
import type { ArmPose } from '../armFrames';
import type { DeskState } from '../deskState';
import type { DeskArt, DeskLayout, Rect } from '../layouts/types';
import { REDUCE_MOTION_KEY } from '../registryKeys';
import {
  COLORS,
  DEPTH,
  DESK,
  DESK_ART_STYLE,
  HALL,
  LABEL_STYLE,
  TEXT_STYLE,
} from '../theme';

/** Lengan perakit digerakkan peti (playAssemblerArm), jadi hanya labelnya yang diberikan. */
export interface DeskArms {
  assembler: Pick<ArmPose, 'label'>;
  packer: ArmPose;
}

interface ArtParts {
  assembler: GameObjects.Image;
  packer: GameObjects.Image;
  assemblerLabel: GameObjects.Text;
  packerLabel: GameObjects.Text;
  lampImage: GameObjects.Image;
  shipped: GameObjects.Text;
}

interface PlainParts {
  lamp: GameObjects.Arc;
}

/**
 * Bagian tetap arena meja barang. Mode bergambar (layout.art ada dan semua
 * tekstur termuat): sabuk dari ubin road-straight, terowongan, lengan, kotak
 * sinyal berskala, rak, lampu bergambar. Mode placeholder: zona persegi dan
 * lingkaran lampu. Peti digambar CrateLayer. Warna lampu selalu disertai
 * label teks.
 */
export class DeskView {
  /** True bila yang tampil adalah mode bergambar. */
  readonly usesArt: boolean;
  private readonly objects: GameObjects.GameObject[] = [];
  private readonly scene: Scene;
  private readonly count: GameObjects.Text;
  private readonly lampLabel: GameObjects.Text;
  private readonly zzz: GameObjects.Text;
  private readonly zzzBaseY: number;
  private readonly mode: GameObjects.Text;
  private readonly art: ArtParts | null;
  private readonly plain: PlainParts | null;
  private armTween: Phaser.Tweens.Tween | null = null;
  private floating = false;

  constructor(scene: Scene, layout: DeskLayout) {
    this.scene = scene;
    const art = layout.art;
    this.usesArt = art !== undefined && DeskView.texturesReady(scene, art);

    const { table } = layout;
    if (art !== undefined && this.usesArt) {
      this.art = this.buildArt(scene, layout, art);
      this.plain = null;
      this.count = this.track(
        scene.add
          .text(
            table.x + table.width / 2,
            table.y + table.height + DESK_ART_STYLE.countGap,
            '',
            { ...TEXT_STYLE, fontSize: DESK_ART_STYLE.countFontSize },
          )
          .setOrigin(0.5, 0)
          .setDepth(DEPTH.slot),
      );
      this.lampLabel = this.track(
        scene.add
          .text(
            layout.lamp.x,
            layout.lamp.y - DESK_ART.lampRed.height / 2 - DESK.lampLabelGap,
            '',
            { ...LABEL_STYLE, fontSize: DESK.lampLabelFontSize },
          )
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.robotLabel),
      );
    } else {
      this.art = null;
      this.addZone(scene, layout.workZone, 'Area Perakit');
      this.addZone(scene, layout.packZone, 'Area Pengepak');
      this.addZone(scene, layout.table, 'Meja Barang', true);
      this.count = this.track(
        scene.add
          .text(
            table.x + table.width / 2,
            table.y + table.height / 2 + 12,
            '',
            { ...TEXT_STYLE, fontSize: DESK.countFontSize, align: 'center' },
          )
          .setOrigin(0.5)
          .setDepth(DEPTH.slot),
      );
      this.plain = {
        lamp: this.track(
          scene.add
            .circle(layout.lamp.x, layout.lamp.y, DESK.lampRadius, DESK.lampRed)
            .setStrokeStyle(DESK.lampStrokeWidth, DESK.lampStroke)
            .setDepth(DEPTH.gate),
        ),
      };
      this.lampLabel = this.track(
        scene.add
          .text(
            layout.lamp.x,
            layout.lamp.y - DESK.lampRadius - DESK.lampLabelGap,
            '',
            { ...TEXT_STYLE, fontSize: DESK.lampLabelFontSize },
          )
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.gate),
      );
    }

    this.zzzBaseY = layout.packerSpot.y - DESK.zzzLift;
    this.zzz = this.track(
      scene.add
        .text(layout.packerSpot.x, this.zzzBaseY, 'zzz', {
          ...TEXT_STYLE,
          fontSize: DESK.zzzFontSize,
          color: '#bfdbfe',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.robotFx)
        .setVisible(false),
    );
    this.mode = this.track(
      scene.add
        .text(layout.battery.x, layout.battery.y + DESK.modeGap, '', {
          ...TEXT_STYLE,
          fontSize: DESK.modeFontSize,
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.slot),
    );
  }

  /** Semua tekstur Level 1-4 sudah termuat (kalau tidak, pakai placeholder). */
  private static texturesReady(scene: Scene, art: DeskArt): boolean {
    const keys = [
      DESK_ART.assembler.key,
      DESK_ART.packer.key,
      DESK_ART.signalBox.key,
      DESK_ART.lampRed.key,
      DESK_ART.lampGreen.key,
      DESK_ART.storage.key,
    ];
    if (art.tunnel !== undefined) keys.push(DESK_ART.tunnel.key);
    return keys.every((key) => scene.textures.exists(key));
  }

  update(state: DeskState, arms?: DeskArms): void {
    this.lampLabel.setText(state.lampLabel);
    this.plain?.lamp.setFillStyle(
      state.lampGreen ? DESK.lampGreen : DESK.lampRed,
    );
    if (this.art !== null) {
      this.count.setText(`barang di kotak: ${state.items} / ${state.target}`);
      this.art.shipped.setText(
        `terkirim: ${state.shipped} / ${state.shippedTarget}`,
      );
      this.art.lampImage.setTexture(
        state.lampGreen ? DESK_ART.lampGreen.key : DESK_ART.lampRed.key,
      );
      if (arms !== undefined) {
        this.art.packer.setFrame(arms.packer.frame);
        this.art.assemblerLabel.setText(arms.assembler.label);
        this.art.packerLabel.setText(arms.packer.label);
      }
    } else {
      this.count.setText(
        `barang: ${state.items} / ${state.target}\n` +
          `terkirim: ${state.shipped} / ${state.shippedTarget}`,
      );
    }
    const sleeping = state.packerMode === 'sleeping';
    this.zzz.setVisible(sleeping);
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    this.setFloating(sleeping && !reduceMotion);
    this.mode.setText(state.modeLabel);
  }

  /** Memutar satu siklus gerak lengan perakit (dipanggil saat peti tiba di capit). */
  playAssemblerArm(durationMs: number): void {
    if (this.art === null) return;
    if (this.scene.registry.get(REDUCE_MOTION_KEY) === true) return;
    const sprite = this.art.assembler;
    const last = DESK_ART.assembler.frames - 1;
    this.armTween?.stop();
    this.armTween = this.scene.tweens.addCounter({
      from: 1,
      to: last + 0.99,
      duration: Math.max(durationMs, 1),
      onUpdate: (tween) => {
        sprite.setFrame(Math.min(last, Math.floor(tween.getValue() ?? 1)));
      },
      onComplete: () => sprite.setFrame(0),
    });
  }

  destroy(): void {
    this.armTween?.stop();
    this.armTween = null;
    this.scene.tweens.killTweensOf(this.zzz);
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
  }

  /** Membangun sabuk, terowongan, sprite, label lengan, dan lampu (mode bergambar). */
  private buildArt(scene: Scene, layout: DeskLayout, art: DeskArt): ArtParts {
    const { conveyor } = art;
    if (scene.textures.exists(ROAD_STRAIGHT.key)) {
      this.track(
        scene.add
          .tileSprite(
            conveyor.x,
            conveyor.y,
            conveyor.width,
            conveyor.height,
            ROAD_STRAIGHT.key,
          )
          .setOrigin(0, 0)
          .setDepth(DEPTH.track),
      );
    } else {
      this.track(
        scene.add
          .rectangle(
            conveyor.x + conveyor.width / 2,
            conveyor.y + conveyor.height / 2,
            conveyor.width,
            conveyor.height,
            DESK_ART_STYLE.conveyorFill,
          )
          .setStrokeStyle(
            DESK_ART_STYLE.conveyorStrokeWidth,
            DESK_ART_STYLE.conveyorStroke,
          )
          .setDepth(DEPTH.track),
      );
    }

    const picture = (
      key: string,
      at: { x: number; y: number },
      frame?: number,
    ): GameObjects.Image =>
      this.track(
        scene.add
          .image(at.x, at.y, key, frame)
          .setOrigin(0, 0)
          .setDepth(DEPTH.slot),
      );
    picture(DESK_ART.storage.key, art.storage);
    if (art.tunnel !== undefined) picture(DESK_ART.tunnel.key, art.tunnel);
    const boxScale = art.signalBoxScale ?? 1;
    picture(DESK_ART.signalBox.key, art.signalBox).setScale(boxScale);
    const assembler = picture(DESK_ART.assembler.key, art.assembler, 0);
    const packer = picture(DESK_ART.packer.key, art.packer, 0);

    const armLabel = (
      at: { x: number; y: number },
      frameWidth: number,
    ): GameObjects.Text =>
      this.track(
        scene.add
          .text(at.x + frameWidth / 2, at.y - DESK_ART_STYLE.armLabelGap, '', {
            ...LABEL_STYLE,
            align: 'center',
          })
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.robotLabel),
      );

    const lampImage = this.track(
      scene.add
        .image(layout.lamp.x, layout.lamp.y, DESK_ART.lampRed.key)
        .setDepth(DEPTH.lock),
    );

    const shipped = this.track(
      scene.add
        .text(
          art.storage.x + DESK_ART.storage.width / 2,
          art.storage.y + DESK_ART.storage.height + DESK_ART_STYLE.countGap,
          '',
          { ...LABEL_STYLE, align: 'center' },
        )
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.robotLabel),
    );
    // Dipakai view lain bila perlu; ukuran sesudah skala ikut layout.
    void scaledSignalBox(boxScale);

    return {
      assembler,
      packer,
      assemblerLabel: armLabel(art.assembler, DESK_ART.assembler.frameWidth),
      packerLabel: armLabel(art.packer, DESK_ART.packer.frameWidth),
      lampImage,
      shipped,
    };
  }

  /** Menyalakan atau mematikan gerak melayang zzz; hanya bertindak saat berubah. */
  private setFloating(on: boolean): void {
    if (on === this.floating) return;
    this.floating = on;
    this.scene.tweens.killTweensOf(this.zzz);
    this.zzz.setY(this.zzzBaseY);
    if (on) {
      this.scene.tweens.add({
        targets: this.zzz,
        y: this.zzzBaseY - DESK.zzzFloat,
        duration: DESK.zzzFloatMs,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private track<T extends GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }

  private addZone(scene: Scene, rect: Rect, title: string, isTable = false) {
    this.track(
      scene.add
        .rectangle(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          rect.width,
          rect.height,
          isTable ? DESK.tableFill : HALL.zoneFill,
          isTable ? 1 : HALL.zoneFillAlpha,
        )
        .setStrokeStyle(
          isTable ? DESK.tableStrokeWidth : HALL.zoneStrokeWidth,
          isTable ? DESK.tableStroke : HALL.zoneStroke,
        )
        .setDepth(DEPTH.track),
    );
    this.track(
      scene.add
        .text(rect.x + rect.width / 2, rect.y + DESK.tableTitleInset, title, {
          ...TEXT_STYLE,
          fontSize: DESK.titleFontSize,
          color: COLORS.text,
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.slot),
    );
  }
}