import { GameObjects, Scene } from 'phaser';
import { TINY_FACTORY, TINY_FRAMES } from '../assetManifest';
import type { CrateMove, DeskFlowPoints } from '../crateFlow';
import type { DeskArt, Point } from '../layouts/types';
import { scaledFrameSize } from '../spriteSheet';
import { DEPTH, DESK_FLOW } from '../theme';

interface Step {
  x: number;
  y: number;
  ms: number;
  /** Skala akhir (opsional), dipakai saat peti mengecil di rak. */
  scale?: number;
}

/**
 * Lapisan peti Level 1-4: peti muncul di perakit, berjalan di sabuk ke kotak
 * sinyal, keluar satu per satu ke lengan pengepak, lalu masuk rak dan memudar.
 * Hanya menggambar gerakan yang diminta (CrateMove); jumlah dan urutannya
 * ditentukan crateFlow.ts dari snapshot. Tanpa tekstur Tiny Factory, lapisan
 * ini tidak menggambar apa pun (angka di label tetap ada).
 */
export class CrateLayer {
  private readonly all = new Set<GameObjects.Image>();
  private readonly inBox: (GameObjects.Image | undefined)[];
  private readonly carried: GameObjects.Image[] = [];
  private readonly enabled: boolean;
  private readonly baseScale: number;
  private carriedReadyAt = 0;
  private destroyed = false;

  constructor(
    private readonly scene: Scene,
    private readonly art: DeskArt,
    private readonly points: DeskFlowPoints,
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
      if (move.kind === 'enter') this.enter(move.slot, speedScale, reduceMotion);
      else if (move.kind === 'toPacker') {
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

  private enter(slot: number, scale: number, reduceMotion: boolean): void {
    const target = this.art.boxSlots[slot];
    if (target === undefined) return;
    const crate = this.spawn(this.points.spawn);
    this.inBox[slot] = crate;
    if (reduceMotion) {
      crate.setPosition(target.x, target.y);
      return;
    }
    this.runSteps(crate, [
      { x: target.x, y: this.points.beltY, ms: DESK_FLOW.enterMs * scale },
      { x: target.x, y: target.y, ms: DESK_FLOW.dropMs * scale },
    ]);
  }

  private toPacker(
    slot: number,
    order: number,
    scale: number,
    reduceMotion: boolean,
  ): void {
    const from = this.art.boxSlots[slot];
    if (from === undefined) return;
    const crate = this.inBox[slot] ?? this.spawn(from);
    this.inBox[slot] = undefined;
    const index = this.carried.length;
    this.carried.push(crate);
    const dest: Point = {
      x: this.points.pickup.x,
      y: this.points.pickup.y - index * DESK_FLOW.carriedStep,
    };
    if (reduceMotion) {
      this.scene.tweens.killTweensOf(crate);
      crate.setPosition(dest.x, dest.y);
      return;
    }
    const delay = order * DESK_FLOW.staggerMs * scale;
    const total =
      delay + (DESK_FLOW.dropMs + DESK_FLOW.toPackerMs) * scale;
    this.carriedReadyAt = Math.max(
      this.carriedReadyAt,
      this.scene.time.now + total,
    );
    this.after(crate, delay, () => {
      this.scene.tweens.killTweensOf(crate);
      this.runSteps(crate, [
        { x: from.x, y: this.points.beltY, ms: DESK_FLOW.dropMs * scale },
        { x: dest.x, y: dest.y, ms: DESK_FLOW.toPackerMs * scale },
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
    const crate = this.carried.shift() ?? this.spawn(this.points.pickup);
    const small =
      this.baseScale * (DESK_FLOW.storageCrateSize / DESK_FLOW.crateSize);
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
        [{ x: dest.x, y: dest.y, ms: DESK_FLOW.toStorageMs * scale, scale: small }],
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

  private spawn(at: Point): GameObjects.Image {
    const crate = this.scene.add
      .image(at.x, at.y, TINY_FACTORY.key, TINY_FRAMES.crate)
      .setScale(this.baseScale)
      .setDepth(DEPTH.gate);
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

  private runSteps(
    crate: GameObjects.Image,
    steps: readonly Step[],
    onDone?: () => void,
    index = 0,
  ): void {
    const step = steps[index];
    if (step === undefined) {
      onDone?.();
      return;
    }
    this.scene.tweens.add({
      targets: crate,
      x: step.x,
      y: step.y,
      ...(step.scale === undefined ? {} : { scale: step.scale }),
      duration: Math.max(step.ms, 1),
      ease: 'Sine.easeInOut',
      onComplete: () => this.runSteps(crate, steps, onDone, index + 1),
    });
  }
}