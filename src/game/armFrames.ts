import type { ThreadState } from '../engine/types';

/** Frame istirahat pada spritesheet lengan (DESK_ART.assembler/packer). */
export const REST_FRAME = 0;

/** Satu lengan yang siap digambar: nomor frame dan teks labelnya. */
export interface ArmPose {
  frame: number;
  label: string;
}

/**
 * Memilih frame lengan. Lengan hanya bergerak saat robotnya RUNNING:
 * frame 1 sampai (frames - 1) berganti tiap tick. Selain itu, atau saat
 * "kurangi animasi" aktif, lengan diam di frame istirahat. Gerak adalah
 * hiasan; status tetap terbaca dari label teks.
 */
export function armFrame(
  state: ThreadState,
  tick: number,
  frames: number,
  reduceMotion: boolean,
): number {
  const moving = frames - 1;
  if (moving < 1 || state !== 'RUNNING' || reduceMotion) return REST_FRAME;
  return REST_FRAME + 1 + (((tick % moving) + moving) % moving);
}

/** Label tiga baris: nama, status, dan putaran. */
export function armLabel(
  name: string,
  stateLabel: string,
  round: number,
  totalRounds: number,
): string {
  return `${name}\n${stateLabel}\nPutaran ${round}/${totalRounds}`;
}