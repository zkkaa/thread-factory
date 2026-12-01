import type { FlowLayout, Point } from './types';

/** Baris titik robot (sama di semua zona agar rapi sejajar). */
const ROWS = [245, 315, 385, 455] as const;
/** Urutan baris dari yang paling dekat pintu/gerbang (y = 350). */
const NEAR_DOOR = [315, 385, 245, 455] as const;

/** Titik baris demi baris (kiri ke kanan, atas ke bawah). */
function grid(xs: readonly number[], ys: readonly number[]): Point[] {
  return ys.flatMap((y) => xs.map((x) => ({ x, y })));
}

/** Titik kolom demi kolom, mengikuti urutan `xs` (kolom terdekat pintu dahulu). */
function columns(xs: readonly number[], ys: readonly number[]): Point[] {
  return xs.flatMap((x) => ys.map((y) => ({ x, y })));
}

/**
 * Arena alur Level 1-5 (kanvas 1280x720), semuanya di dalam HUD_SAFE.
 * Dari kiri ke kanan: A kerja (x 355) | celah 35 px berisi jalan | B aula
 * (x 505) | C papan stok (x 770) | D pengepak (x 1010) | E selesai (x 1135).
 * Jarak antar titik robot minimal 60 px (HALL.minSpotGap).
 *
 * Jalan di zona B memakai skala 0.6: lebar jalan 38 px, ubin belokan 58 px.
 * Dua lajur berpusat di y 311 dan 389; belokan atas (y 292 sampai 350) dan
 * bawah (y 350 sampai 408) bertemu tepat di y 350, tepat di tepi zona A.
 */
export const flow1_5: FlowLayout = {
  kind: 'flow',
  id: '1-5-flow',
  area: 'aula',
  packerId: 'P',
  tools: { mutexId: 'meja', semaphoreId: 'kartu', conditionId: 'lampu' },
  hallSpan: { start: 1, end: 3 },
  stockSpan: { start: 4, end: 6 },

  workZone: { x: 355, y: 140, width: 115, height: 430 },
     workSpots: [181, 221, 261, 301, 341, 381, 421, 461].map((y) => ({
    x: 408,
    y,
  })),

  hallZone: { x: 505, y: 140, width: 255, height: 430 },
  // Empat pertama di lajur (indeks 0 dan 1 paling dekat gerbang), empat
  // sisanya berdiri di samping lajur.
  hallQueueSpots: [
    { x: 605, y: 311 },
    { x: 605, y: 389 },
    { x: 545, y: 311 },
    { x: 545, y: 389 },
    { x: 605, y: 251 },
    { x: 605, y: 449 },
    { x: 545, y: 251 },
    { x: 545, y: 449 },
  ],
  hallDoor: { x: 640, y: 350 },
  machines: [
    { x: 735, y: 303 },
    { x: 735, y: 381 },
  ],
  overflowSpots: [
    { x: 735, y: 243 },
    { x: 735, y: 441 },
    { x: 675, y: 251 },
    { x: 675, y: 449 },
    { x: 735, y: 509 },
    { x: 675, y: 509 },
  ],

  stockZone: { x: 770, y: 140, width: 230, height: 430 },
  stockBoard: { x: 780, y: 168, width: 210, height: 54 },
  stockQueueSpots: columns([860, 800], NEAR_DOOR),
  stockDoor: { x: 890, y: 350 },
  stockSpots: grid([920, 980], ROWS),

  packZone: { x: 1010, y: 140, width: 115, height: 430 },
  packerSpot: { x: 1067, y: 345 },
  lamp: { x: 1067, y: 290 },
  battery: { x: 1060, y: 420 },

  doneZone: { x: 1135, y: 140, width: 120, height: 430 },
  doneSpots: grid([1165, 1225], ROWS),

  // Penempatan gambar; setel dengan mata dari tangkapan layar.
  art: {
    roadScale: 0.6,
    gate: { center: { x: 640, y: 350 }, scale: 0.18 },
    machineArmScale: 0.5,
    signalBox: { center: { x: 1067, y: 215 }, scale: 0.3 },
    packerArmScale: 0.8,
    storage: { center: { x: 1197, y: 525 }, scale: 0.55 },
        // Dua lajur keluar dari A (y 233 dan 467), tiap lajur dua belokan (S),
    // lalu lurus di y 311 dan 389 sampai tepi zona B (x 760).
        // Dua lajur sampai x 770, tiap lajur belok ke tengah (x 809), lalu satu
    // jalan lurus di y 350 sampai gerbang mutex (x 890).
    belts: [
      { x: 544, y: 292, width: 226, height: 38 },
      { x: 544, y: 370, width: 226, height: 38 },
      { x: 790, y: 331, width: 100, height: 38 },
    ],
    corners: [
      // A ke B: lajur atas turun, lajur bawah naik.
      { x: 466, y: 214, corner: 'tr' },
      { x: 486, y: 272, corner: 'bl' },
      { x: 466, y: 428, corner: 'br' },
      { x: 486, y: 370, corner: 'tl' },
      // B ke C: kedua lajur belok ke tengah.
      { x: 770, y: 292, corner: 'tr' },
      { x: 770, y: 350, corner: 'br' },
    ],
        // Rute robot mengikuti jalan: dari A, turun/naik lewat dua belokan, lurus.
    route: {
      spineX: 458,
      lanes: [
        {
          y: 311,
          approach: [
            { x: 466, y: 233 },
            { x: 494, y: 244 },
            { x: 505, y: 272 },
            { x: 516, y: 300 },
            { x: 544, y: 311 },
          ],
        },
        {
          y: 389,
          approach: [
            { x: 466, y: 467 },
            { x: 494, y: 456 },
            { x: 505, y: 428 },
            { x: 516, y: 400 },
            { x: 544, y: 389 },
          ],
        },
      ],
    },
        // Kolom pijakan hall-slots.png: skala 0.5, nozel berakhir di x sekitar 480.
       column: { x: 372, y: 160, scale: 0.39 },
  },
};