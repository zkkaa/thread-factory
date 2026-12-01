import type { BoardLayout } from './types';

/** Papan pengumuman Level 2-2; semua di dalam HUD_SAFE (x 350..1260, y 80..580). */
export const layout2_2: BoardLayout = {
  kind: 'board',
  id: '2-2',
  boardId: 'papan',
  board: { x: 594, y: 145, width: 432, height: 335 },
  readerZone: { x: 358, y: 120, width: 214, height: 420 },
  writerZone: { x: 1050, y: 165, width: 198, height: 330 },
  readerIds: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'],
  // Dua kolom, tiga baris: urut R1, R2 (baris atas), R3, R4, R5, R6.
  readerSpots: [
    { x: 416, y: 200 },
    { x: 514, y: 200 },
    { x: 416, y: 320 },
    { x: 514, y: 320 },
    { x: 416, y: 440 },
    { x: 514, y: 440 },
  ],
  writerIds: ['W1', 'W2'],
  writerSpots: [
    { x: 1149, y: 265 },
    { x: 1149, y: 395 },
  ],
};
