import { GameObjects, Scene } from 'phaser';
import { TINY_FACTORY, TINY_FRAMES } from '../assetManifest';
import type { CrateMove, DeskFlowPoints } from '../crateFlow';
import type { DeskArt, Point } from '../layouts/types';
import { scaledFrameSize } from '../spriteSheet';
import { DEPTH, DESK_FLOW } from '../theme';

/** Di belakang sprite terowongan dan mesin (DEPTH.slot), supaya peti tampak keluar dari dalamnya. */
const BEHIND = DEPTH.slot - 0.5;

interface Step {
  x: number;
  y: number;
  ms: number;
  /** Skala akhir (opsional). */
  scale?: number;
  /** Dipanggil begitu peti tiba di titik ini. */
  onArrive?: () => void;
  /** Jeda sebelum langkah berikutnya. */
  pauseMs?: number;
}

/**
 * Lapisan peti Level 1-4: peti keluar dari terowongan, berjalan di sabuk ke
 * capit perakit (lengan bergerak saat tiba), lalu ke kotak sinyal dan
 * menumpuk di sana. Saat kotak penuh, peti maju satu per satu ke pengepak,
 * masuk rak, dan memudar. Hanya menggambar gerakan yang diminta (CrateMove);
 * jumlah dan urutannya ditentukan crateFlow.ts dari snapshot.
 */
export class CrateLayer {
  private readonly all = new Set<GameObjects.Image>();
  private readonly inBox: (GameObjects.Image | undefined)[];
  private readonly carried: GameObjects.Image[] = [];
  private readonly enabled: boolean;
  private readonly baseScale: number;
  private carriedReadyAt = 0;
  private run = 0;
  private destroyed = false;

  constructor(
    private readonly scene: Scene,
    private readonly art: DeskArt,
    private readonly points: DeskFlowPoints,
    /** Dipanggil saat peti tiba di capit; argumen = lama gerak lengan (ms). */
    private readonly onGrip: (ms: number) => void,
  ) {
    this.enabled = scene.textures.exists(TINY_FACTORY.key);
    this.baseScale = DESK_FLOW.crateSize / scaledFrameSize(TINY_FACTORY);
    this.inBox = art.boxSlots.map(() => undefined);
  }

  /** `speedScale` = 1 / kecepatan simulasi (kecepatan 5x berarti 0.2). */
  apply(
    moves: readonly CrateMove[],
    speedScale: number,
    reduceMotion: boolean,
  ): void {
    if (!this.enabled || this.destroyed) return;
    for (const move of moves) {
      if (move.kind === 'enter') {
        this.enter(move.slot, move.order, speedScale, reduceMotion);
      } else if (move.kind === 'toPacker') {
        this.toPacker(move.slot, move.order, speedScale, reduceMotion);
      } else {
        this.toStorage(move.slot, move.order, speedScale, reduceMotion);
      }
    }
  }

  destroy(): void {
    this.destroyed = true;
    for (const crate of this.all) {
      this.scene.tweens.killTweensOf(crate);
      crate.destroy();
    }
    this.all.clear();
    this.carried.length = 0;
  }

  private sizeScale(size: number): number {
    return this.baseScale * (size / DESK_FLOW.crateSize);
  }

  private enter(
    slot: number,
    order: number,
    scale: number,
    reduceMotion: boolean,
  ): void {
    const target = this.art.boxSlots[slot];
    if (target === undefined) return;
    const boxScale = this.sizeScale(DESK_FLOW.boxCrateSize);
    const crate = this.spawn(this.points.spawn, BEHIND);
    this.inBox[slot] = crate;
    if (reduceMotion) {
      crate.setPosition(target.x, target.y).setScale(boxScale);
      crate.setDepth(DEPTH.gate);
      return;
    }
    const { grip, beltY } = this.points;
    this.after(crate, order * DESK_FLOW.staggerMs * scale, () => {
      this.runSteps(crate, [
        {
          x: grip.x,
          y: beltY,
          ms: DESK_FLOW.enterMs * scale,
          onArrive: () => {
            crate.setDepth(DEPTH.gate);
            this.onGrip(DESK_FLOW.armMs * scale);
          },
          pauseMs: (DESK_FLOW.armMs + DESK_FLOW.armPauseMs) * scale,
        },
        {
          x: target.x,
          y: beltY,
          ms: DESK_FLOW.toBoxMs * scale,
          scale: boxScale,
        },
        { x: target.x, y: target.y, ms: DESK_FLOW.dropMs * scale },
      ]);
    });
  }

  private toPacker(
    slot: number,
    order: number,
    scale: number,
    reduceMotion: boolean,
  ): void {
    const from = this.art.boxSlots[slot];
    if (from === undefined) return;
    const crate =
      this.inBox[slot] ??
      this.spawn(from, DEPTH.gate).setScale(
        this.sizeScale(DESK_FLOW.boxCrateSize),
      );
    this.inBox[slot] = undefined;
    const index = this.carried.length;
    this.carried.push(crate);
    const dest: Point = {
      x: this.points.pickup.x,
      y: this.points.pickup.y - index * DESK_FLOW.carriedStep,
    };
    if (reduceMotion) {
      this.scene.tweens.killTweensOf(crate);
      crate.setPosition(dest.x, dest.y).setScale(this.baseScale);
      crate.setDepth(DEPTH.gate);
      return;
    }
    const delay = order * DESK_FLOW.staggerMs * scale;
    const total = delay + (DESK_FLOW.dropMs + DESK_FLOW.toPackerMs) * scale;
    this.carriedReadyAt = Math.max(
      this.carriedReadyAt,
      this.scene.time.now + total,
    );
    this.after(crate, delay, () => {
      this.scene.tweens.killTweensOf(crate);
      crate.setDepth(DEPTH.gate);
      this.runSteps(crate, [
        { x: from.x, y: this.points.beltY, ms: DESK_FLOW.dropMs * scale },
        {
          x: dest.x,
          y: dest.y,
          ms: DESK_FLOW.toPackerMs * scale,
          scale: this.baseScale,
        },
      ]);
    });
  }

  private toStorage(
    slot: number,
    order: number,
    scale: number,
    reduceMotion: boolean,
  ): void {
    const dest = this.art.storageSlots[slot];
    if (dest === undefined) return;
    const crate =
      this.carried.shift() ?? this.spawn(this.points.pickup, DEPTH.gate);
    const small = this.sizeScale(DESK_FLOW.storageCrateSize);
    if (reduceMotion) {
      this.scene.tweens.killTweensOf(crate);
      crate.setPosition(dest.x, dest.y).setScale(small);
      return;
    }
    // Tunggu peti terakhir tiba di lengan pengepak, lalu berangkat bergiliran.
    const wait =
      Math.max(0, this.carriedReadyAt - this.scene.time.now) +
      order * DESK_FLOW.staggerMs * scale;
    this.after(crate, wait, () => {
      this.scene.tweens.killTweensOf(crate);
      this.runSteps(
        crate,
        [
          {
            x: dest.x,
            y: dest.y,
            ms: DESK_FLOW.toStorageMs * scale,
            scale: small,
          },
        ],
        () => this.fadeAway(crate, scale),
      );
    });
  }

  private fadeAway(crate: GameObjects.Image, scale: number): void {
    this.scene.tweens.add({
      targets: crate,
      alpha: 0,
      delay: DESK_FLOW.holdMs * scale,
      duration: DESK_FLOW.fadeMs * scale,
      onComplete: () => {
        this.all.delete(crate);
        crate.destroy();
      },
    });
  }

  private spawn(at: Point, depth: number): GameObjects.Image {
    const crate = this.scene.add
      .image(at.x, at.y, TINY_FACTORY.key, TINY_FRAMES.crate)
      .setScale(this.baseScale)
      .setDepth(depth);
    this.all.add(crate);
    return crate;
  }

  /** Menjalankan `fn` setelah `ms`, kecuali peti atau lapisan sudah dibuang. */
  private after(crate: GameObjects.Image, ms: number, fn: () => void): void {
    if (ms <= 0) {
      fn();
      return;
    }
    this.scene.time.delayedCall(ms, () => {
      if (!this.destroyed && crate.active) fn();
    });
  }

  /** Rangkaian langkah; rangkaian baru pada peti yang sama membatalkan yang lama. */
  private runSteps(
    crate: GameObjects.Image,
    steps: readonly Step[],
    onDone?: () => void,
  ): void {
    this.run += 1;
    const id = this.run;
    crate.setData('run', id);
    this.step(crate, steps, 0, id, onDone);
  }

  private step(
    crate: GameObjects.Image,
    steps: readonly Step[],
    index: number,
    id: number,
    onDone?: () => void,
  ): void {
    const stale = (): boolean =>
      this.destroyed || !crate.active || crate.getData('run') !== id;
    const current = steps[index];
    if (current === undefined) {
      if (!stale()) onDone?.();
      return;
    }
    this.scene.tweens.add({
      targets: crate,
      x: current.x,
      y: current.y,
      ...(current.scale === undefined ? {} : { scale: current.scale }),
      duration: Math.max(current.ms, 1),
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (stale()) return;
        current.onArrive?.();
        const next = (): void => {
          if (!stale()) this.step(crate, steps, index + 1, id, onDone);
        };
        const pause = current.pauseMs ?? 0;
        if (pause > 0) this.scene.time.delayedCall(pause, next);
        else next();
      },
    });
  }
}