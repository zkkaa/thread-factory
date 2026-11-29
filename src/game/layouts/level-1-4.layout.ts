import type { DeskLayout } from './types';

/**
 * Meja barang Level 1-4 (kanvas 1280x720), semuanya di dalam HUD_SAFE
 * (theme.ts) dan di atas dok toolbox (DOCK_ZONE): terowongan di ujung kiri
 * sabuk, perakit, kotak sinyal (diskala 70%) dengan lampu di atasnya,
 * pengepak dan meter baterainya, lalu rak penyimpanan di ujung sabuk.
 *
 * Kotak sinyal berkapasitas 3 peti (boxSlots, koordinat sesudah skala);
 * rak penyimpanan menampung semua barang target (storageSlots, 9 peti).
 * Angka disetel dari tangkapan layar; tes validasi menjaga zona, jarak,
 * batas HUD, dan jumlah slot peti.
 */
export const layout1_4: DeskLayout = {
  kind: 'desk',
  id: '1-4',
  assemblerId: 'A',
  packerId: 'P',
  workZone: { x: 565, y: 230, width: 150, height: 190 },
  table: { x: 750, y: 191, width: 158, height: 229 },
  packZone: { x: 935, y: 240, width: 130, height: 240 },
  assemblerSpot: { x: 640, y: 320 },
  packerSpot: { x: 1000, y: 320 },
  lamp: { x: 829, y: 222 },
  battery: { x: 1000, y: 410 },
  art: {
    conveyor: { x: 0, y: 310, width: 1088, height: 64 },
    tunnel: { x: 0, y: 294 },
    assembler: { x: 580, y: 252 },
    signalBox: { x: 770, y: 236 },
    signalBoxScale: 0.7,
    packer: { x: 950, y: 266 },
    storage: { x: 1070, y: 259 },
    boxSlots: [
      { x: 829, y: 361 },
      { x: 829, y: 331 },
      { x: 829, y: 301 },
    ],
    storageSlots: [
      { x: 1082, y: 344 },
      { x: 1098, y: 344 },
      { x: 1114, y: 344 },
      { x: 1130, y: 344 },
      { x: 1146, y: 344 },
      { x: 1162, y: 344 },
      { x: 1178, y: 344 },
      { x: 1194, y: 344 },
      { x: 1210, y: 344 },
    ],
  },
};