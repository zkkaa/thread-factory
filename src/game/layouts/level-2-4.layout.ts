import { BELT_ART, DESK_ART } from '../assetManifest';
import type { TripleLayout } from './types';

/**
 * Arena Level 2-4: tiga arena komponen dalam HUD_SAFE (x 350..1260,
 * y 80..580). Ban di kiri atas, meja teknisi di kiri bawah, dan papan
 * pengumuman beserta pembaca/penulis di sisi kanan.
 */
export const layout2_4: TripleLayout = {
  kind: 'triple',
  id: '2-4',
  belt: {
    kind: 'belt',
    id: '2-4-ban',
    bufferId: 'ban',
    belt: { x: 356, y: 132, width: 174, height: 96 },
    art: {
      beltTexture: BELT_ART.belt.key,
      producerSheet: {
        key: DESK_ART.assembler.key,
        frames: DESK_ART.assembler.frames,
        width: 48,
        height: 52,
      },
      consumerSheet: {
        key: DESK_ART.packer.key,
        frames: DESK_ART.packer.frames,
        width: 44,
        height: 52,
      },
      robotSize: 52,
    },
    producerZone: { x: 260, y: 82, width: 92, height: 204 },
    consumerZone: { x: 534, y: 82, width: 92, height: 204 },
    producerIds: ['P1', 'P2'],
    producerSpots: [
      { x: 306, y: 132 },
      { x: 306, y: 234 },
    ],
    consumerIds: ['C1', 'C2'],
    consumerSpots: [
      { x: 580, y: 132 },
      { x: 580, y: 234 },
    ],
  },
  board: {
    kind: 'board',
    id: '2-4-papan',
    boardId: 'papan',
    board: { x: 788, y: 108, width: 320, height: 270 },
    readerZone: { x: 646, y: 100, width: 136, height: 320 },
    writerZone: { x: 1114, y: 136, width: 138, height: 250 },
    readerIds: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'],
    readerSpots: [
      { x: 682, y: 152 },
      { x: 746, y: 152 },
      { x: 682, y: 242 },
      { x: 746, y: 242 },
      { x: 682, y: 332 },
      { x: 746, y: 332 },
    ],
    writerIds: ['W1', 'W2'],
    writerSpots: [
      { x: 1183, y: 204 },
      { x: 1183, y: 306 },
    ],
  },
  table: {
    kind: 'table',
    id: '2-4-meja',
    table: { center: { x: 404, y: 444 }, radius: 64 },
    seatIds: ['T1', 'T2', 'T3', 'T4', 'T5'],
    seats: [
      { x: 404, y: 326 },
      { x: 516, y: 408 },
      { x: 473, y: 539 },
      { x: 335, y: 539 },
      { x: 292, y: 408 },
    ],
    forkIds: ['kunci-1', 'kunci-2', 'kunci-3', 'kunci-4', 'kunci-5'],
    forks: [
      { x: 435, y: 402 },
      { x: 453, y: 460 },
      { x: 404, y: 496 },
      { x: 355, y: 460 },
      { x: 373, y: 402 },
    ],
  },
};
