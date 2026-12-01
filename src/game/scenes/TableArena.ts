import type { GameObjects, Scene } from 'phaser';
import type { Snapshot } from '../../engine/types';
import type { ThreadDef } from '../../engine/types';
import { robotFrameFor } from '../assetManifest';
import type { Point, TableLayout } from '../layouts/types';
import { DEPTH, STATE_STYLE, TABLE, TABLE_ART, TEXT_STYLE } from '../theme';
import { getThreadStepProgress } from '../tableProgress';
import { HallRobotView } from '../views/HallRobotView';
import { computeCoffman, type CoffmanKey } from '../../engine/coffman';

interface ForkView {
  id: string;
  dot: GameObjects.Arc;
  /** Gambar kunci inggris; null bila tekstur belum termuat. */
  wrench: GameObjects.Image | null;
  label: GameObjects.Text;
}

interface ProgressView {
  track: GameObjects.Arc;
  fill: GameObjects.Arc;
  label: GameObjects.Text;
}

/** Gambar teknisi beserta alas berwarna state (warna selalu disertai label teks). */
interface TechnicianView {
  image: GameObjects.Image;
  base: GameObjects.Ellipse;
}

const COFFMAN_KEYS: readonly CoffmanKey[] = [
  'mutualExclusion',
  'holdAndWait',
  'noPreemption',
  'circularWait',
];

const COFFMAN_LABEL: Record<CoffmanKey, string> = {
  mutualExclusion: 'Mutual Exclusion',
  holdAndWait: 'Hold and Wait',
  noPreemption: 'No Preemption',
  circularWait: 'Circular Wait',
};

const TABLE_TEXTURE = 'meja-bundar';
const FORK_TEXTURE = 'kunci-inggris';

/** Kunci tekstur teknisi menurut urutan kursi: teknisi-1 sampai teknisi-5. */
function technicianTexture(index: number): string {
  return `teknisi-${index + 1}`;
}

/**
 * Arena meja bundar (Level 2-3), dipakai LevelScene bila layout berjenis 'table'.
 * Teknisi diam di kursinya (HallRobotView tetap menggambar label dan efeknya,
 * gambar teknisi dipasang di atasnya); yang berubah adalah status teknisi,
 * posisi kunci inggris, garis dari kunci ke pemegangnya, cincin progres
 * langkah, dan spanduk DEADLOCK. Semua nilai berasal dari snapshot engine;
 * tidak ada aturan permainan di sini.
 */
export class TableArena {
  private readonly robots: HallRobotView[];
  private readonly technicians: (TechnicianView | null)[] = [];
  private readonly progress = new Map<string, ProgressView>();
  private readonly threadDefs: ReadonlyMap<string, ThreadDef>;
  private readonly forks: ForkView[] = [];
  private readonly objects: GameObjects.GameObject[] = [];
  private readonly links: GameObjects.Graphics;
  private readonly banner: GameObjects.Text;
  private readonly coffman: {
    key: CoffmanKey;
    box: GameObjects.Rectangle;
    text: GameObjects.Text;
  }[] = [];

  constructor(
    scene: Scene,
    private readonly layout: TableLayout,
    threads: readonly ThreadDef[],
    snapshot: Readonly<Snapshot>,
  ) {
    this.threadDefs = new Map(threads.map((thread) => [thread.id, thread]));
    const { center, radius } = layout.table;

    if (scene.textures.exists(TABLE_TEXTURE)) {
      const tableImage = scene.add
        .image(center.x, center.y, TABLE_TEXTURE)
        .setDepth(DEPTH.track);
      tableImage.setScale(
        (radius * 2 * TABLE_ART.tableScale) / tableImage.width,
      );
      this.objects.push(tableImage);
    } else {
      // Placeholder bila gambar belum termuat (ARCHITECTURE bagian 15).
      this.objects.push(
        scene.add
          .circle(
            center.x,
            center.y,
            radius,
            TABLE.tableFill,
            TABLE.tableFillAlpha,
          )
          .setStrokeStyle(TABLE.tableStrokeWidth, TABLE.tableStroke)
          .setDepth(DEPTH.track),
      );
    }
    this.objects.push(
      scene.add
        .text(center.x, center.y, 'Meja Teknisi', {
          ...TEXT_STYLE,
          fontSize: TABLE.titleFontSize,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.track + 0.1),
    );

    this.links = scene.add.graphics().setDepth(DEPTH.segment);

    layout.forks.forEach((p, i) => {
      const dot = scene.add
        .circle(p.x, p.y, TABLE.forkRadius, TABLE.forkFree)
        .setStrokeStyle(TABLE.forkStrokeWidth, TABLE.forkStroke)
        .setDepth(DEPTH.gate);
      let wrench: GameObjects.Image | null = null;
      if (scene.textures.exists(FORK_TEXTURE)) {
        wrench = scene.add
          .image(p.x, p.y, FORK_TEXTURE)
          .setDepth(DEPTH.gate + 0.2);
        wrench.setScale(TABLE_ART.forkHeight / wrench.height);
      }
      const label = scene.add
        .text(p.x, p.y + TABLE.forkLabelGap, '', {
          ...TEXT_STYLE,
          fontSize: TABLE.forkFontSize,
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.gate);
      this.forks.push({ id: layout.forkIds[i] ?? '', dot, wrench, label });
    });

    this.banner = scene.add
      .text(
        center.x,
        TABLE.bannerY,
        'DEADLOCK! Semua teknisi saling menunggu',
        {
          ...TEXT_STYLE,
          fontSize: TABLE.bannerFontSize,
          color: TABLE.bannerText,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.robotFx)
      .setVisible(false);

    const panel = layout.coffmanPanel;
    if (panel !== undefined) {
      COFFMAN_KEYS.forEach((key, i) => {
        const y = panel.y + i * (TABLE.coffmanHeight + TABLE.coffmanGap);
        const box = scene.add
          .rectangle(
            panel.x + TABLE.coffmanWidth / 2,
            y + TABLE.coffmanHeight / 2,
            TABLE.coffmanWidth,
            TABLE.coffmanHeight,
            TABLE.coffmanOff,
          )
          .setStrokeStyle(TABLE.coffmanStrokeWidth, TABLE.coffmanStroke)
          .setDepth(DEPTH.track);
        const text = scene.add
          .text(
            panel.x + TABLE.coffmanWidth / 2,
            y + TABLE.coffmanHeight / 2,
            '',
            {
              ...TEXT_STYLE,
              fontSize: TABLE.coffmanFontSize,
            },
          )
          .setOrigin(0.5)
          .setDepth(DEPTH.slot);
        this.coffman.push({ key, box, text });
      });
    }

      this.robots = snapshot.threads.map((thread, index) => {
      const seat = this.seatOf(thread.id) ?? layout.seats[index] ?? center;
      const definition = this.threadDefinition(thread.id);
      this.createProgressView(scene, thread.id, seat, definition, thread);
      const technician = this.createTechnician(scene, index, seat, thread);
      this.technicians.push(technician);
      const robot = new HallRobotView(scene, thread, {
        start: seat,
        spriteFrame: robotFrameFor(index),
        totalRounds: definition.repeat ?? 1,
      });
      // Bila gambar teknisi termuat, pelat dan sprite lama disembunyikan.
      if (technician !== null) robot.hideBody();
      return robot;
    });

    this.update(snapshot);
  }

  /** Memperbarui teknisi, kunci, garis pemegang, dan spanduk dari snapshot. */
  update(snapshot: Readonly<Snapshot>): void {
    snapshot.threads.forEach((thread, index) => {
      this.robots[index]?.update(thread, false);
      const tech = this.technicians[index];
      if (tech !== undefined && tech !== null) {
        tech.base.setFillStyle(STATE_STYLE[thread.state].color);
      }
      const view = this.progress.get(thread.id);
      if (view === undefined) return;

      const { completedSteps, totalSteps, fraction } = getThreadStepProgress(
        thread,
        this.threadDefinition(thread.id),
      );
      view.fill.setEndAngle(-90 + 360 * fraction);
      view.label.setText(`Langkah ${completedSteps}/${totalSteps}`);
    });

    const names = new Map(snapshot.threads.map((t) => [t.id, t.label]));
    this.links.clear();
    this.links.lineStyle(TABLE.linkWidth, TABLE.forkHeld, TABLE.linkAlpha);

    this.forks.forEach((fork, i) => {
      const mutex = snapshot.mutexes.find((m) => m.id === fork.id);
      const owner = mutex?.owner ?? null;
      const number = i + 1;
      fork.dot.setFillStyle(owner === null ? TABLE.forkFree : TABLE.forkHeld);
      fork.label.setText(
        owner === null
          ? `Kunci ${number}\nBEBAS`
          : `Kunci ${number}\nDipegang ${names.get(owner) ?? owner}`,
      );
      const seat = owner === null ? undefined : this.seatOf(owner);
      const spot = this.layout.forks[i];
      if (seat !== undefined && spot !== undefined) {
        this.links.lineBetween(spot.x, spot.y, seat.x, seat.y);
      }
      // Kunci bergeser ke pemegangnya; kembali ke meja saat bebas.
      if (fork.wrench !== null && spot !== undefined) {
        const shift = seat === undefined ? 0 : TABLE_ART.forkHeldShift;
        const from = seat ?? spot;
        fork.wrench.setPosition(
          spot.x + (from.x - spot.x) * shift,
          spot.y + (from.y - spot.y) * shift,
        );
      }
    });

    const cycle = snapshot.deadlock ?? [];
    this.links.lineStyle(TABLE.cycleWidth, TABLE.cycleStroke, 1);
    cycle.forEach((id, i) => {
      const next = cycle[(i + 1) % cycle.length];
      const from = this.seatOf(id);
      const to = next === undefined ? undefined : this.seatOf(next);
      if (from !== undefined && to !== undefined) {
        this.links.lineBetween(from.x, from.y, to.x, to.y);
      }
    });

    const coffman = computeCoffman(snapshot);
    for (const item of this.coffman) {
      const on = coffman[item.key];
      item.box.setFillStyle(on ? TABLE.coffmanOn : TABLE.coffmanOff);
      item.text.setText(`${COFFMAN_LABEL[item.key]}: ${on ? 'ADA' : 'tidak'}`);
    }

    this.banner.setVisible(Boolean(snapshot.deadlock));
  }

  destroy(): void {
    for (const robot of this.robots) robot.destroy();
    for (const tech of this.technicians) {
      tech?.image.destroy();
      tech?.base.destroy();
    }
    this.technicians.length = 0;
    for (const view of this.progress.values()) {
      view.track.destroy();
      view.fill.destroy();
      view.label.destroy();
    }
    this.progress.clear();
    for (const fork of this.forks) {
      fork.dot.destroy();
      fork.wrench?.destroy();
      fork.label.destroy();
    }
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
    this.links.destroy();
    this.banner.destroy();
    for (const item of this.coffman) {
      item.box.destroy();
      item.text.destroy();
    }
  }

  private seatOf(threadId: string): Point | undefined {
    const index = this.layout.seatIds.indexOf(threadId);
    return index < 0 ? undefined : this.layout.seats[index];
  }

  private threadDefinition(threadId: string): ThreadDef {
    const definition = this.threadDefs.get(threadId);
    if (definition === undefined) {
      throw new Error(`Definisi teknisi "${threadId}" tidak ditemukan.`);
    }
    return definition;
  }

  /** Gambar teknisi di atas sprite lama milik HallRobotView; null bila tekstur belum ada. */
  private createTechnician(
    scene: Scene,
    index: number,
    seat: Point,
    thread: Snapshot['threads'][number],
  ): TechnicianView | null {
    const key = technicianTexture(index);
    if (!scene.textures.exists(key)) return null;
    const base = scene.add
      .ellipse(
        seat.x,
        seat.y + TABLE_ART.baseDrop,
        TABLE_ART.baseWidth,
        TABLE_ART.baseHeight,
        STATE_STYLE[thread.state].color,
      )
      .setDepth(DEPTH.robotSprite + 0.2);
    const image = scene.add
      .image(seat.x, seat.y, key)
      .setDepth(DEPTH.robotSprite + 0.3);
    image.setScale(TABLE_ART.technicianHeight / image.height);
    return { image, base };
  }

  private createProgressView(
    scene: Scene,
    threadId: string,
    seat: Point,
    definition: ThreadDef,
    thread: Snapshot['threads'][number],
  ): void {
    const track = scene.add
      .arc(seat.x, seat.y, TABLE.progressRadius, -90, 270)
      .setFillStyle(TABLE.progressTrack, 0)
      .setStrokeStyle(TABLE.progressStrokeWidth, TABLE.progressTrack)
      .setDepth(DEPTH.robotGlow + 0.3);
    const { fraction, completedSteps, totalSteps } = getThreadStepProgress(
      thread,
      definition,
    );
    const fill = scene.add
      .arc(seat.x, seat.y, TABLE.progressRadius, -90, -90 + 360 * fraction)
      .setFillStyle(TABLE.progressFill, 0)
      .setStrokeStyle(TABLE.progressStrokeWidth, TABLE.progressFill)
      .setDepth(DEPTH.robotGlow + 0.4);
    const label = scene.add
      .text(
        seat.x,
        seat.y - TABLE.progressRadius - TABLE.progressLabelGap,
        `Langkah ${completedSteps}/${totalSteps}`,
        { ...TEXT_STYLE, fontSize: TABLE.progressFontSize },
      )
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.robotLabel);

    this.progress.set(threadId, { track, fill, label });
  }
}