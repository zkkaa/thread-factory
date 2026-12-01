import type { FlowLayout, Point } from './types';

/**
 * Geseran seluruh susunan ke kiri (piksel). Semua zona dari A sampai gerbang
 * mutex ikut bergeser sebesar ini, sehingga ruang di kanan (zona D dan E)
 * bertambah. Zona C ikut melebar/menyempit lewat rumus lebarnya.
 * Sebelumnya 80; sekarang 120 (tambahan 40 px).
 */
const DX = 120;

/** Baris titik robot (sama di semua zona agar rapi sejajar). */
const ROWS = [245, 315, 385, 455] as const;

/** Titik baris demi baris (kiri ke kanan, atas ke bawah). */
function grid(xs: readonly number[], ys: readonly number[]): Point[] {
  return ys.flatMap((y) => xs.map((x) => ({ x, y })));
}

/** Titik pusat belokan U (tempat dua lajur menyatu), sebelum gerbang mutex. */
const MERGE: Point = { x: 809 - DX, y: 350 };

/**
 * Arena alur Level 1-5 (kanvas 1280x720).
 * Dari kiri ke kanan: A kerja | B aula | C papan stok | D pengepak | E selesai.
 * Jalan lurus di y 350 berlanjut dari belokan U, lewat gerbang mutex dan area
 * kritis, sampai lengan pengepak. Di zona D, kotak sinyal duduk di atas jalan
 * itu (lampu di atasnya), lalu lengan pengepak di ujung jalan.
 */
export const flow1_5: FlowLayout = {
  kind: 'flow',
  id: '1-5-flow',
  area: 'aula',
  packerId: 'P',
  tools: { mutexId: 'meja', semaphoreId: 'kartu', conditionId: 'lampu' },
  hallSpan: { start: 1, end: 3 },
  stockSpan: { start: 4, end: 6 },

  workZone: { x: 355 - DX, y: 140, width: 115, height: 430 },
  workSpots: [181, 221, 261, 301, 341, 381, 421, 461].map((y) => ({
    x: 408 - DX,
    y,
  })),

  hallZone: { x: 505 - DX, y: 140, width: 255, height: 430 },
  hallQueueSpots: [
    { x: 605 - DX, y: 311 },
    { x: 605 - DX, y: 389 },
    { x: 545 - DX, y: 311 },
    { x: 545 - DX, y: 389 },
    { x: 605 - DX, y: 251 },
    { x: 605 - DX, y: 449 },
    { x: 545 - DX, y: 251 },
    { x: 545 - DX, y: 449 },
  ],
  hallDoor: { x: 640 - DX, y: 350 },
  machines: [
    { x: 735 - DX, y: 303 },
    { x: 735 - DX, y: 381 },
  ],
  // Titik robot di aula (mesin dan luapan) turun sekian piksel supaya sejajar
  // dengan sumbu jalan (y 311 dan 389). Lengan perakit tetap di `machines`.
  hallSpotDy: 8,

  overflowSpots: [
    { x: 735 - DX, y: 243 },
    { x: 735 - DX, y: 441 },
    { x: 675 - DX, y: 251 },
    { x: 675 - DX, y: 449 },
    { x: 735 - DX, y: 509 },
    { x: 675 - DX, y: 509 },
  ],

  // Tepi kanan zona C = 770 + 190 = 960 (dulu 1000).
  stockZone: { x: 770 - DX, y: 140, width: 190 + DX, height: 430 },
  stockBoard: { x: 780 - DX, y: 168, width: 170 + DX, height: 54 },
  // Antre di atas jalan lurus (indeks 0 paling dekat gerbang), sisanya
  // berdiri di sisi jalan.
  stockQueueSpots: [
    { x: 810, y: 350 },
    { x: 750, y: 350 },
    { x: 690, y: 350 },
    { x: 810, y: 290 },
    { x: 810, y: 410 },
    { x: 750, y: 290 },
    { x: 750, y: 410 },
    { x: 810, y: 470 },
  ],
  stockDoor: { x: 836, y: 350 },
  stockSpots: grid([866, 926], ROWS),

  // Zona D: kotak sinyal (x 1015) dan lengan pengepak (x 1090) di jalan y 350.
  packZone: { x: 965, y: 140, width: 160, height: 430 },
  packerSpot: { x: 1090, y: 345 },
  lamp: { x: 1015, y: 294 },
  battery: { x: 1068, y: 420 },

  doneZone: { x: 1135, y: 140, width: 120, height: 430 },
  doneSpots: grid([1165, 1225], ROWS),

  art: {
    roadScale: 0.6,
    gate: { center: { x: 640 - DX, y: 350 }, scale: 0.18 },
    machineArmScale: 0.5,
    signalBox: { center: { x: 1015, y: 350 }, scale: 0.4 },
    packerArmScale: 0.8,
    storage: { center: { x: 1197, y: 350 }, scale: 0.55 },
    belts: [
      { x: 544 - DX, y: 292, width: 226, height: 38 },
      { x: 544 - DX, y: 370, width: 226, height: 38 },
      // Dari belokan U sampai gerbang mutex (x 836).
      { x: 790 - DX, y: 331, width: 46 + DX, height: 38 },
      // Sesudah gerbang: lewat area kritis, kotak sinyal, sampai lengan pengepak.
      { x: 836, y: 331, width: 254, height: 38 },
    ],
    criticalArea: { x: 842, y: 225, width: 104, height: 250 },
    corners: [
      // A ke B: lajur atas turun, lajur bawah naik.
      { x: 466 - DX, y: 214, corner: 'tr' },
      { x: 486 - DX, y: 272, corner: 'bl' },
      { x: 466 - DX, y: 428, corner: 'br' },
      { x: 486 - DX, y: 370, corner: 'tl' },
      // B ke C: kedua lajur belok ke tengah.
      { x: 770 - DX, y: 292, corner: 'tr' },
      { x: 770 - DX, y: 350, corner: 'br' },
    ],
    // Rute robot mengikuti jalan: A -> dua belokan -> lajur -> U -> gerbang.
    route: {
      spineX: 458 - DX,
      lanes: [
        {
          y: 311,
          approach: [
            { x: 466 - DX, y: 233 },
            { x: 494 - DX, y: 244 },
            { x: 505 - DX, y: 272 },
            { x: 516 - DX, y: 300 },
            { x: 544 - DX, y: 311 },
          ],
          // Lengkung seperempat lingkaran (radius 39) dari ujung lajur ke MERGE.
          leave: [
            { x: 710 - DX + 60, y: 311 },
            { x: 729 - DX + 80, y: 316 },
            { x: 744 - DX + 80, y: 331 },
            { x: MERGE.x, y: MERGE.y },
          ],
        },
        {
          y: 389,
          approach: [
            { x: 466 - DX, y: 467 },
            { x: 494 - DX, y: 456 },
            { x: 505 - DX, y: 428 },
            { x: 516 - DX, y: 400 },
            { x: 544 - DX, y: 389 },
          ],
          leave: [
            { x: 710 - DX + 60, y: 389 },
            { x: 729 - DX + 80, y: 384 },
            { x: 744 - DX + 80, y: 369 },
            { x: MERGE.x, y: MERGE.y },
          ],
        },
      ],
      merge: MERGE,
      gate: { x: 836, y: 350 },
    },
    column: { x: 372 - DX, y: 160, scale: 0.39 },
  },
};