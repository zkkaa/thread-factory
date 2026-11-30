import type { Instruction } from '../engine/types';
import type { LevelDefinition } from '../levels/types';
import { DESK_ART } from './assetManifest';
import type { DeskArt, Point } from './layouts/types';
import { DESK_FLOW } from './theme';

type SpinUntil = Extract<Instruction, { op: 'SPIN_UNTIL' }>;

/** Jumlah peti yang tampil: di kotak sinyal dan yang sudah terkirim ke rak. */
export interface CrateCounts {
  box: number;
  shipped: number;
}

export type CrateMove =
  /** Peti baru muncul di perakit lalu berjalan ke slot kotak. */
  | { kind: 'enter'; slot: number; order: number }
  /** Peti keluar dari slot kotak menuju lengan pengepak. */
  | { kind: 'toPacker'; slot: number; order: number }
  /** Peti pindah dari lengan pengepak ke slot rak, lalu memudar. */
  | { kind: 'toStorage'; slot: number; order: number };

/** Variabel dan kapasitas kotak sinyal, dibaca dari data level (bukan angka tetap). */
export function deskBoxSpec(
  level: LevelDefinition,
  packerId: string,
): { variable: string; capacity: number } {
  const packer = level.threads.find((thread) => thread.id === packerId);
  const spin = packer?.program.find(
    (instruction): instruction is SpinUntil => instruction.op === 'SPIN_UNTIL',
  );
  if (spin !== undefined) {
    return { variable: spin.variable, capacity: spin.atLeast };
  }
  return {
    variable: level.goal.target.variable,
    capacity: level.goal.target.value,
  };
}

const clamp = (value: number, max: number): number =>
  Math.max(0, Math.min(Number.isFinite(value) ? Math.round(value) : 0, max));

/** Membaca jumlah peti dari variabel bersama pada snapshot; dibatasi 0..maksimum. */
export function crateCounts(
  sharedVars: Readonly<Record<string, number>>,
  box: { variable: string; capacity: number },
  shipped: { variable: string; target: number },
): CrateCounts {
  return {
    box: clamp(sharedVars[box.variable] ?? 0, box.capacity),
    shipped: clamp(sharedVars[shipped.variable] ?? 0, shipped.target),
  };
}

/**
 * Selisih dua keadaan menjadi daftar gerakan peti. Murni: tidak ada aturan
 * permainan di sini, hanya cara menggambar perubahan angka dari engine.
 * `boxSlotCount` membatasi slot kotak yang tersedia.
 */
export function diffCrates(
  prev: CrateCounts,
  next: CrateCounts,
  boxSlotCount: number,
): CrateMove[] {
  const moves: CrateMove[] = [];
  const from = Math.min(prev.box, boxSlotCount);
  const to = Math.min(next.box, boxSlotCount);

  if (to > from) {
    for (let slot = from; slot < to; slot += 1) {
      moves.push({ kind: 'enter', slot, order: slot - from });
    }
  } else if (to < from) {
    for (let slot = to; slot < from; slot += 1) {
      moves.push({ kind: 'toPacker', slot, order: slot - to });
    }
  }

  for (let slot = prev.shipped; slot < next.shipped; slot += 1) {
    moves.push({ kind: 'toStorage', slot, order: slot - prev.shipped });
  }
  return moves;
}

export interface DeskFlowPoints {
  /** Tempat peti muncul, di dalam terowongan (tersembunyi di belakangnya). */
  spawn: Point;
  /** Capit perakit: tempat peti berhenti saat lengan bergerak. */
  grip: Point;
  /** Garis tengah sabuk. */
  beltY: number;
  /** Tempat peti menunggu di lengan pengepak. */
  pickup: Point;
}

/** Titik-titik aliran peti, semuanya diturunkan dari layout dan ukuran aset. */
export function deskFlowPoints(art: DeskArt): DeskFlowPoints {
  const beltY = art.conveyor.y + art.conveyor.height / 2;
  const origin = art.tunnel?.x ?? art.conveyor.x;
  return {
    beltY,
    spawn: { x: origin + DESK_FLOW.tunnelSpawnInset, y: beltY },
    grip: {
      x: art.assembler.x + DESK_ART.assembler.frameWidth - DESK_FLOW.gripInset,
      y: beltY,
    },
    pickup: { x: art.packer.x + DESK_FLOW.pickupInset, y: beltY },
  };
}