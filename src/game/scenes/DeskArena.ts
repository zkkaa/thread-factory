import type { Scene } from 'phaser';
import type { SimEvent, Snapshot, ThreadSnapshot } from '../../engine/types';
import type { LevelDefinition } from '../../levels/types';
import { DESK_ART, robotFrameFor } from '../assetManifest';
import { armFrame, armLabel, type ArmPose } from '../armFrames';
import { deriveDeskState, sawSignal } from '../deskState';
import type { DeskLayout } from '../layouts/types';
import { REDUCE_MOTION_KEY } from '../registryKeys';
import { STATE_STYLE } from '../theme';
import { BatteryMeter } from '../views/BatteryMeter';
import { DeskView } from '../views/DeskView';
import { HallRobotView } from '../views/HallRobotView';

/**
 * Arena meja barang (Level 1-4), dipakai LevelScene bila layout berjenis
 * 'desk'. Mode bergambar: lengan sprite menjadi wujud robot (nama dan status
 * tampil sebagai label di atas lengan). Mode placeholder: HallRobotView
 * seperti sebelumnya. Keadaan meja berasal dari deriveDeskState (murni).
 * Lampu hijau begitu event COND_SIGNAL terlihat dan tetap hijau sampai arena
 * dibangun ulang. Tidak ada aturan permainan di sini.
 */
export class DeskArena {
  private readonly view: DeskView;
  private readonly assembler: HallRobotView | null;
  private readonly packer: HallRobotView | null;
  private readonly battery: BatteryMeter;
  private readonly assemblerIndex: number;
  private readonly packerIndex: number;
  private readonly variable: string;
  private readonly target: number;
  private readonly rounds: Readonly<Record<string, number>>;
  private signaled = false;

  constructor(
    private readonly scene: Scene,
    private readonly layout: DeskLayout,
    level: LevelDefinition,
    snapshot: Readonly<Snapshot>,
  ) {
    this.variable = level.goal.target.variable;
    this.target = level.goal.target.value;
    this.rounds = Object.fromEntries(
      level.threads.map((def) => [def.id, def.repeat ?? 1]),
    );
    this.view = new DeskView(scene, layout);
    this.assemblerIndex = this.indexOf(snapshot, layout.assemblerId);
    this.packerIndex = this.indexOf(snapshot, layout.packerId);

    const make = (index: number, at: DeskLayout['assemblerSpot']) => {
      const thread = snapshot.threads[index];
      if (thread === undefined) throw new Error('Thread tidak ada.');
      return new HallRobotView(scene, thread, {
        start: at,
        spriteFrame: robotFrameFor(index),
        totalRounds: this.rounds[thread.id] ?? 1,
      });
    };
    // Mode bergambar: lengan sudah menjadi robot, jadi kotak robot tidak dibuat.
    this.assembler = this.view.usesArt
      ? null
      : make(this.assemblerIndex, layout.assemblerSpot);
    this.packer = this.view.usesArt
      ? null
      : make(this.packerIndex, layout.packerSpot);
    this.battery = new BatteryMeter(
      scene,
      layout.battery.x,
      layout.battery.y,
      1,
    );
    this.update(snapshot);
  }

  update(snapshot: Readonly<Snapshot>, events: readonly SimEvent[] = []): void {
    if (!this.signaled && sawSignal(events)) this.signaled = true;
    const assembler = snapshot.threads[this.assemblerIndex];
    const packer = snapshot.threads[this.packerIndex];
    if (assembler !== undefined) this.assembler?.update(assembler, false);
    if (packer !== undefined) this.packer?.update(packer, false);

    const state = deriveDeskState(
      snapshot,
      this.layout.packerId,
      this.variable,
      this.target,
      this.signaled,
    );
    const arms =
      this.view.usesArt && assembler !== undefined && packer !== undefined
        ? {
            assembler: this.pose(
              assembler,
              snapshot.tick,
              DESK_ART.assembler.frames,
            ),
            packer: this.pose(packer, snapshot.tick, DESK_ART.packer.frames),
          }
        : undefined;
    this.view.update(state, arms);
    this.battery.update(state.battery);
  }

  destroy(): void {
    this.assembler?.destroy();
    this.packer?.destroy();
    this.battery.destroy();
    this.view.destroy();
  }

  private pose(thread: ThreadSnapshot, tick: number, frames: number): ArmPose {
    const total = this.rounds[thread.id] ?? 1;
    const round =
      thread.state === 'TERMINATED'
        ? total
        : Math.min(thread.iteration + 1, total);
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    return {
      frame: armFrame(thread.state, tick, frames, reduceMotion),
      label: armLabel(
        thread.label,
        STATE_STYLE[thread.state].label,
        round,
        total,
      ),
    };
  }

  private indexOf(snapshot: Readonly<Snapshot>, id: string): number {
    const index = snapshot.threads.findIndex((thread) => thread.id === id);
    if (index < 0) throw new Error(`Thread "${id}" tidak ada di snapshot.`);
    return index;
  }
}