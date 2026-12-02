// src/game/views/HallRobotView.ts
import { GameObjects, Scene, Scenes } from 'phaser';
import type { ThreadId, ThreadSnapshot } from '../../engine/types';
import { TINY_FACTORY } from '../assetManifest';
import type { Point } from '../layouts/types';
import { REDUCE_MOTION_KEY } from '../registryKeys';
import { deriveRobotFx } from '../robotFx';
import {
  COLORS,
  DEPTH,
  HALL,
  LABEL_STYLE,
  ROBOT_FX,
  ROBOT_SIZE,
  ROBOT_SPRITE,
  STATE_STYLE,
} from '../theme';

export interface HallRobotOptions {
  start: Point;
  /** Nomor frame sprite robot pada spritesheet TINY_FACTORY. */
  spriteFrame: number;
  /** Kunci spritesheet khusus peran; bila tidak tersedia, sprite bawaan dipakai. */
  spriteKey?: string;
  /** Jumlah frame pada spritesheet khusus peran untuk animasi berulang. */
  spriteFrameCount?: number;
  /** Ukuran tampilan sprite khusus peran (piksel). */
  spriteSize?: { width: number; height: number };
  /** Ukuran pelat dasar untuk sprite khusus peran (piksel). */
  plateRobotSize?: number;
  /** Waktu antar frame animasi (ms). */
  frameDuration?: number;
  /** Jumlah putaran program (ThreadDef.repeat). */
  totalRounds: number;
  /** Label satu baris (id robot) di atas robot, untuk arena yang rapat. */
  compactLabel?: boolean;
}

/** Fade di bawah ini (ms) dilewati: robot langsung pindah. */
const MIN_FADE_MS = 120;

/** Titik pada garis patah `points` di pecahan panjang `t` (0..1). */
function pointAlong(points: readonly Point[], t: number): Point {
  const first = points[0];
  if (first === undefined) return { x: 0, y: 0 };
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a !== undefined && b !== undefined) {
      total += Math.hypot(b.x - a.x, b.y - a.y);
    }
  }
  if (total === 0) return { ...first };
  let remaining = Math.min(Math.max(t, 0), 1) * total;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a === undefined || b === undefined) continue;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining <= length && length > 0) {
      const u = remaining / length;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    remaining -= length;
  }
  const last = points[points.length - 1];
  return last === undefined ? { ...first } : { ...last };
}

/**
 * Robot di arena aula: pelat berwarna state, sprite, dan label. Berpindah
 * lurus (moveTo), berjalan lewat titik rute (walk), atau memudar lalu muncul
 * di tujuan (respawn). View ini hanya menggambar. Tanpa tekstur sprite,
 * hanya pelat yang tampil (placeholder).
 */
export class HallRobotView {
  readonly threadId: ThreadId;
  private readonly scene: Scene;
  private readonly totalRounds: number;
  private readonly compactLabel: boolean;
  private readonly box: GameObjects.Rectangle;
  /** Keadaan tampil bawaan pelat (tersembunyi bila memakai sprite khusus). */
  private readonly boxDefaultVisible: boolean;
  private readonly sprite: GameObjects.Image | null;
  private readonly spriteFrameCount: number;
  private readonly frameDuration: number;
  private animating = false;
  private frameIndex = 0;
  private animTimer = 0;
  private readonly label: GameObjects.Text;
  private readonly ring: GameObjects.Rectangle;
  private readonly labelOffset: number;
  /** Posisi saat ini; dianimasikan tween. */
  private readonly pos: Point;
  /** Pecahan perjalanan walk (0..1), dianimasikan tween. */
  private readonly progress = { t: 0 };
  /** Kekeruhan fade respawn (0..1), dianimasikan tween. */
  private readonly fade = { a: 1 };
  private fading = false;
  /** Alpha dasar menurut state (READY dibekukan = pudar). */
  private baseAlpha = 1;
  /** True bila badan robot disembunyikan (label tetap tampil). */
  private bodyHidden = false;
  /** True bila seluruh robot (badan dan label) disembunyikan. */
  private gone = false;

  constructor(scene: Scene, thread: ThreadSnapshot, options: HallRobotOptions) {
    this.scene = scene;
    this.threadId = thread.id;
    this.totalRounds = options.totalRounds;
    this.compactLabel = options.compactLabel ?? false;
    this.pos = { ...options.start };
    const { x, y } = options.start;

    const customKey = options.spriteKey;
    const hasCustomSprite =
      customKey !== undefined && scene.textures.exists(customKey);
    const hasDefaultSprite = scene.textures.exists(TINY_FACTORY.key);
    const hasSprite = hasCustomSprite || hasDefaultSprite;
    const baseSize = hasCustomSprite
      ? (options.plateRobotSize ?? ROBOT_SIZE)
      : ROBOT_SIZE;
    const plateSize = hasSprite
      ? baseSize + ROBOT_SPRITE.platePadding * 2
      : ROBOT_SIZE;
    this.labelOffset = plateSize / 2 + HALL.robotLabelGap;

    this.boxDefaultVisible = !hasCustomSprite;
    this.box = scene.add
      .rectangle(x, y, plateSize, plateSize, STATE_STYLE[thread.state].color)
      .setStrokeStyle(HALL.robotStroke, COLORS.robotBorder)
      .setVisible(this.boxDefaultVisible)
      .setDepth(DEPTH.robot);
    const spriteWidth = hasCustomSprite
      ? (options.spriteSize?.width ?? baseSize)
      : ROBOT_SIZE;
    const spriteHeight = hasCustomSprite
      ? (options.spriteSize?.height ?? baseSize)
      : ROBOT_SIZE;
    this.sprite =
      hasCustomSprite && customKey !== undefined
        ? scene.add
            .image(x, y, customKey, 0)
            .setDisplaySize(spriteWidth, spriteHeight)
            .setDepth(DEPTH.robotSprite)
        : hasDefaultSprite
          ? scene.add
              .image(x, y, TINY_FACTORY.key, options.spriteFrame)
              .setDisplaySize(ROBOT_SIZE, ROBOT_SIZE)
              .setDepth(DEPTH.robotSprite)
          : null;
    this.spriteFrameCount = hasCustomSprite
      ? (options.spriteFrameCount ?? 1)
      : 1;
    this.frameDuration = options.frameDuration ?? 200;
    if (this.spriteFrameCount > 1 && this.sprite !== null) {
      this.scene.events.on(Scenes.Events.UPDATE, this.onSceneUpdate, this);
    }
    this.label = scene.add
      .text(x, y, '', { ...LABEL_STYLE, fontSize: HALL.robotLabelFontSize })
      .setOrigin(0.5, this.compactLabel ? 1 : 0)
      .setDepth(DEPTH.robotLabel);
    const ringSize = baseSize + ROBOT_FX.glowPadding * 2;
    this.ring = scene.add
      .rectangle(
        x,
        y,
        ringSize,
        ringSize,
        ROBOT_FX.glowColor,
        ROBOT_FX.glowFillAlpha,
      )
      .setStrokeStyle(ROBOT_FX.glowStroke, ROBOT_FX.glowColor)
      .setDepth(DEPTH.robotGlow)
      .setVisible(false);

    this.place(x, y);
    this.update(thread, false);
  }

  /**
   * Menyesuaikan warna, efek Si Penjadwal, dan label dengan keadaan thread.
   * `overflow` = robot menempati kursi luapan (aula kelebihan kapasitas): diberi
   * garis tepi merah dan baris teks BENTROK, jadi tidak hanya warna.
   */
  update(thread: ThreadSnapshot, overflow: boolean): void {
    const style = STATE_STYLE[thread.state];
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    const fx = deriveRobotFx(thread.state, reduceMotion);

    this.box.setFillStyle(style.color);
    this.baseAlpha = fx.frozen ? ROBOT_FX.frozenAlpha : 1;
    // Selama fade respawn, alpha dipegang tween, bukan update().
    if (!this.fading) this.applyAlpha(1);
    if (overflow) {
      this.box.setStrokeStyle(HALL.overloadStrokeWidth, HALL.overloadColor);
    } else if (fx.frozen) {
      this.box.setStrokeStyle(ROBOT_FX.iceStroke, ROBOT_FX.iceColor);
    } else {
      this.box.setStrokeStyle(
        fx.glow ? HALL.robotGlowStroke : HALL.robotStroke,
        COLORS.robotBorder,
      );
    }
    this.ring.setVisible(fx.glow && !this.bodyHidden && !this.gone);

    if (this.compactLabel) {
      this.label.setText(overflow ? `${thread.id}!` : thread.id);
      return;
    }
    const round =
      thread.state === 'TERMINATED'
        ? this.totalRounds
        : Math.min(thread.iteration + 1, this.totalRounds);
    const lines = [
      thread.label,
      style.label,
      `Putaran ${round}/${this.totalRounds}`,
    ];
    if (overflow) lines.push('BENTROK');
    this.label.setText(lines.join('\n'));
  }

  /** Berpindah lurus ke `point` dalam `durationMs`; gerak lama dihentikan dulu. */
  moveTo(point: Point, durationMs: number): void {
    this.walk([point], durationMs);
  }

  /** Menyembunyikan pelat, sprite, dan cincin; label tetap tampil. */
  setBodyHidden(hidden: boolean): void {
    this.bodyHidden = hidden;
    this.refreshVisibility();
  }

  /**
   * Menyembunyikan atau menampilkan seluruh robot (badan, label, cincin).
   * Dipakai arena alur untuk robot yang sudah selesai dan masuk zona E.
   */
  setGone(gone: boolean): void {
    if (this.gone === gone) return;
    this.gone = gone;
    if (gone) this.cancelMotion();
    this.refreshVisibility();
  }

  /**
   * Berjalan dari posisi sekarang lewat `points` (titik terakhir = tujuan),
   * dengan total durasi `durationMs`. Gerak lama dihentikan dulu.
   * `onArrive` dipanggil bila robot sampai tujuan (tidak dipanggil bila
   * gerakannya dibatalkan gerakan lain).
   */
  walk(
    points: readonly Point[],
    durationMs: number,
    onArrive?: () => void,
  ): void {
    const end = points[points.length - 1];
    if (end === undefined) return;
    this.cancelMotion();
    if (durationMs <= 0) {
      this.place(end.x, end.y);
      onArrive?.();
      return;
    }
    const path: Point[] = [{ ...this.pos }, ...points];
    this.progress.t = 0;
    this.scene.tweens.add({
      targets: this.progress,
      t: 1,
      duration: durationMs,
      ease: 'Linear',
      onUpdate: () => {
        const p = pointAlong(path, this.progress.t);
        this.place(p.x, p.y);
      },
      onComplete: () => onArrive?.(),
    });
  }

  /**
   * Memudar, pindah ke `point`, lalu muncul lagi. Dilewati (langsung pindah)
   * bila "kurangi animasi" aktif atau durasi terlalu pendek.
   */
  respawn(point: Point, durationMs: number): void {
    this.cancelMotion();
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    if (reduceMotion || durationMs < MIN_FADE_MS) {
      this.place(point.x, point.y);
      return;
    }
    const half = durationMs / 2;
    this.fading = true;
    this.fade.a = 1;
    this.scene.tweens.add({
      targets: this.fade,
      a: 0,
      duration: half,
      onUpdate: () => this.applyAlpha(this.fade.a),
      onComplete: () => {
        this.place(point.x, point.y);
        this.scene.tweens.add({
          targets: this.fade,
          a: 1,
          duration: half,
          onUpdate: () => this.applyAlpha(this.fade.a),
          onComplete: () => this.endFade(),
        });
      },
    });
  }

  /** Mengaktifkan atau menjeda animasi frame spritesheet (kembali ke frame 0 saat berhenti). */
  setAnimating(active: boolean): void {
    if (this.animating === active) return;
    this.animating = active;
    if (!active && this.sprite !== null && this.spriteFrameCount > 1) {
      this.animTimer = 0;
      this.frameIndex = 0;
      this.sprite.setFrame(0);
    }
  }

  /**
   * Menyembunyikan pelat, sprite bawaan, dan cincin sorot. Dipakai arena yang
   * menggambar robotnya sendiri (Level 2-3); label teks tetap tampil.
   */
  hideBody(): void {
    this.setBodyHidden(true);
  }

  destroy(): void {
    if (this.spriteFrameCount > 1 && this.sprite !== null) {
      this.scene.events.off(Scenes.Events.UPDATE, this.onSceneUpdate, this);
    }
    this.scene.tweens.killTweensOf(this.progress);
    this.scene.tweens.killTweensOf(this.fade);
    this.box.destroy();
    this.sprite?.destroy();
    this.label.destroy();
    this.ring.destroy();
  }

  /** Menyesuaikan tampil/sembunyi semua bagian menurut `gone` dan `bodyHidden`. */
  private refreshVisibility(): void {
    const body = !this.gone && !this.bodyHidden;
    this.box.setVisible(body && this.boxDefaultVisible);
    this.sprite?.setVisible(body);
    this.label.setVisible(!this.gone);
    if (!body) this.ring.setVisible(false);
  }

  private onSceneUpdate(_time: number, delta: number): void {
    if (!this.animating || this.sprite === null || this.spriteFrameCount <= 1) {
      return;
    }
    if (this.scene.registry.get(REDUCE_MOTION_KEY) === true) return;
    this.animTimer += delta;
    if (this.animTimer < this.frameDuration) return;
    this.animTimer %= this.frameDuration;
    this.frameIndex = (this.frameIndex + 1) % this.spriteFrameCount;
    this.sprite.setFrame(this.frameIndex);
  }

  /** Menghentikan semua gerak dan mengembalikan alpha normal. */
  private cancelMotion(): void {
    this.scene.tweens.killTweensOf(this.progress);
    this.scene.tweens.killTweensOf(this.fade);
    if (this.fading) this.endFade();
  }

  private endFade(): void {
    this.fading = false;
    this.fade.a = 1;
    this.applyAlpha(1);
  }

  /** Alpha akhir = alpha dasar state x faktor fade. */
  private applyAlpha(factor: number): void {
    const alpha = this.baseAlpha * factor;
    this.box.setAlpha(alpha);
    this.sprite?.setAlpha(alpha);
    this.label.setAlpha(factor);
    this.ring.setAlpha(factor);
  }

  private place(x: number, y: number): void {
    this.pos.x = x;
    this.pos.y = y;
    this.box.setPosition(x, y);
    this.sprite?.setPosition(x, y);
    this.ring.setPosition(x, y);
    this.label.setPosition(
      x,
      this.compactLabel ? y - this.labelOffset : y + this.labelOffset,
    );
  }
}