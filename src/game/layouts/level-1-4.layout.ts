import type { DeskLayout } from './types';

/**
 * Meja barang Level 1-4 (kanvas 1280x720), semuanya di dalam HUD_SAFE
 * (theme.ts) dan di atas dok toolbox (DOCK_ZONE): perakit di kiri, kotak
 * sinyal (meja barang) di tengah dengan lampu di atasnya, pengepak dan meter
 * baterainya di kanan, rak penyimpanan di ujung sabuk.
 *
 * Kotak sinyal berkapasitas 3 peti (boxSlots), diisi ulang tiap gelombang;
 * rak penyimpanan menampung semua barang target (storageSlots, 9 peti).
 *
 * Posisi gambar (`art`) adalah usulan awal dari mockup konsep, digeser agar
 * masuk area aman HUD; setel dari tangkapan layar saat view bergambar
 * dipasang. Zona (workZone, table, packZone) membungkus sprite masing-masing.
 * Tes validasi menjaga zona, jarak, batas HUD, dan jumlah slot peti.
 */
export const layout1_4: DeskLayout = {
  kind: 'desk',
  id: '1-4',
  assemblerId: 'A',
  packerId: 'P',
  workZone: { x: 360, y: 230, width: 140, height: 170 },
  table: { x: 600, y: 110, width: 180, height: 306 },
  packZone: { x: 890, y: 240, width: 130, height: 240 },
  assemblerSpot: { x: 430, y: 320 },
  packerSpot: { x: 950, y: 320 },
  lamp: { x: 690, y: 152 },
  battery: { x: 950, y: 410 },
  art: {
    conveyor: { x: 352, y: 310, width: 736, height: 64 },
    assembler: { x: 370, y: 252 },
    signalBox: { x: 606, y: 168 },
    packer: { x: 900, y: 266 },
    storage: { x: 1070, y: 259 },
    boxSlots: [
      { x: 690, y: 346 },
      { x: 690, y: 298 },
      { x: 690, y: 250 },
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