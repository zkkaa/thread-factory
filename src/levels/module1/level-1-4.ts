import type { Instruction, ThreadDef } from '../../engine/types';
import type { LevelDefinition } from '../types';

/**
 * Batas tick busy waiting yang masih dianggap hemat. Kapasitas baterai bawaan
 * 20 tick (engine/metrics.ts); di atas batas ini baterai pengepak lebih dari
 * setengah terkuras.
 */
export const LEVEL_1_4_BUSY_WAIT_LIMIT = 10;
/** Kapasitas baterai pengepak: setelah segini tick busy waiting, ia mati dan pabrik berhenti. */
export const LEVEL_1_4_BATTERY_TICKS = 40;

/** Kapasitas kotak sinyal: pengepak baru boleh bekerja saat isinya segini. */
export const LEVEL_1_4_BOX_CAPACITY = 3;

/** Jumlah gelombang (putaran program); total barang = gelombang x kapasitas. */
export const LEVEL_1_4_WAVES = 3;

/** Satu barang: dirakit lalu ditambahkan ke kotak sinyal (+1). */
const ONE_ITEM: Instruction[] = [
  { op: 'WORK', ticks: 18 },
  { op: 'READ', from: 'barang', into: 'r' },
  { op: 'COMPUTE', reg: 'r', add: 1 },
  { op: 'WRITE', reg: 'r', to: 'barang' },
];

/**
 * Perakit: satu putaran = satu gelombang = 3 barang. Panjang program 12, jadi
 * slot sinyal yang benar adalah slot 12 (sesudah WRITE barang ketiga).
 */
export const LEVEL_1_4_ASSEMBLER_PROGRAM: Instruction[] = Array.from(
  { length: LEVEL_1_4_BOX_CAPACITY },
  () => ONE_ITEM,
).flat();

/**
 * Pengepak (program awal): menunggu sambil terus mengecek kotak (busy
 * waiting), lalu mengepak 3 barang dan mencatatnya di `terkirim`. Lampu Sinyal
 * (T-091) mengganti SPIN_UNTIL dengan tidur. Register `n` berakhir bernilai
 * (barang yang dilihat - 3); nilai negatif berarti pengepak bangun terlalu cepat.
 */
export const LEVEL_1_4_PACKER_PROGRAM: Instruction[] = [
  { op: 'SPIN_UNTIL', variable: 'barang', atLeast: LEVEL_1_4_BOX_CAPACITY },
  { op: 'READ', from: 'barang', into: 'n' },
  { op: 'WORK', ticks: 3 },
  { op: 'COMPUTE', reg: 'n', add: -LEVEL_1_4_BOX_CAPACITY },
  { op: 'WRITE', reg: 'n', to: 'barang' },
  { op: 'READ', from: 'terkirim', into: 't' },
  { op: 'COMPUTE', reg: 't', add: LEVEL_1_4_BOX_CAPACITY },
  { op: 'WRITE', reg: 't', to: 'terkirim' },
];

export const LEVEL_1_4_THREADS: ThreadDef[] = [
  {
    id: 'A',
    label: 'Perakit',
    program: LEVEL_1_4_ASSEMBLER_PROGRAM.map((ins) => ({ ...ins })),
    repeat: LEVEL_1_4_WAVES,
  },
  {
    id: 'P',
    label: 'Pengepak',
    program: LEVEL_1_4_PACKER_PROGRAM.map((ins) => ({ ...ins })),
    repeat: LEVEL_1_4_WAVES,
  },
];

const TOTAL_ITEMS = LEVEL_1_4_BOX_CAPACITY * LEVEL_1_4_WAVES;

/**
 * Level 1-4 (Lampu Sinyal): kotak sinyal berkapasitas 3, diisi tiga gelombang.
 * Pengepak baru boleh bekerja setelah kotak berisi 3 barang. Tanpa sinyal, ia
 * terus mengecek (busy waiting): core terpakai sia-sia dan baterainya terkuras.
 * Dengan Lampu Sinyal (condition variable) ia tidur sampai dibangunkan, dan
 * sinyal yang sama dipakai ulang di tiap gelombang.
 * `cores: 2` agar perakit dan pengepak berjalan bersamaan.
 */
export const level1_4: LevelDefinition = {
  id: '1-4',
  module: 1,
  title: 'Lampu Sinyal',
  intro: [
    {
      mood: 'netral',
      text:
        'Sekarang bagian pengepakan. Kotak sinyal memuat 3 barang. Perakit ' +
        'mengisinya sampai penuh, lalu pengepak mengangkut ketiganya. ' +
        'Ada 3 gelombang, jadi 9 barang.',
    },
    {
      mood: 'sedih',
      text:
        'Tanpa pengaman, pengepak terus bertanya, "Sudah penuh belum?" ' +
        'Itu busy waiting: sia-sia dan baterai terkuras. Batasnya 10 tick; ' +
        'kalau baterai habis (40 tick), pengepak mati dan pabrik berhenti.',
    },
    {
      mood: 'senang',
      text:
        'Alatmu Lampu Sinyal: pengepak tidur, perakit menyalakan lampu ' +
        'setelah barang ketiga siap, di setiap gelombang. Tentukan di mana ' +
        'lampunya menyala.',
    },
  ],

  hints: [
    'Lihat meter baterai pengepak. Apa yang dia lakukan selama menunggu barang?',
    'Terus-menerus mengecek kotak disebut busy waiting: tenaga terpakai padahal ' +
      'belum ada yang bisa dikerjakan. Dengan Lampu Sinyal, pengepak bisa tidur ' +
      'sampai dibangunkan.',
    'Pasang Lampu Sinyal di robot perakit, tepat sesudah WRITE (slot 4): saat ' +
      'barang ketiga sudah ditulis ke kotak. Pilihanmu berlaku di semua gelombang. ' +
      'Kalau lampu menyala lebih awal, pengepak bangun padahal barang belum cukup.',
  ],

  concepts: ['Condition variable', 'Menunggu dengan tidur vs busy waiting'],

  explanation: {
    pass:
      'Robot pengepak menunggu menggunakan Lampu Sinyal (condition variable), ' +
      'sehingga tidak perlu terus-menerus mengecek kotak dan menggunakan core. ' +
      'Saat menunggu, robot melepas Pintu Mutex. Ketika bangun, robot mengambil ' +
      'mutex kembali sebelum memeriksa jumlah barang. Condition variable tidak ' +
      'menggantikan mutex. Sinyal hanya membangunkan robot yang menunggu, ' +
      'sedangkan jumlah barang tetap harus diperiksa kembali. Sinyal yang sama ' +
      'dipakai berulang di tiap gelombang.',

    fail:
      'Tanpa menggunakan Lampu Sinyal, robot pengepak akan terus mengecek kotak ' +
      'meskipun barang belum cukup. Hal ini membuat core terpakai sia-sia ' +
      '(busy waiting). Jika sinyal dikirim sebelum barang mencapai 3, robot ' +
      'pengepak bisa bangun terlalu cepat. Gunakan condition variable bersama ' +
      'mutex dan kirim sinyal setelah robot perakit menulis barang ketiga.',
  },
  resultTitle: {
    pass: 'Bagus! Pengepak Hemat Baterai!',
    fail: 'Waduh, Baterai Pengepak Terkuras!',
  },
  layoutId: '1-4',
  threads: LEVEL_1_4_THREADS,
  sharedVars: { barang: 0, terkirim: 0 },
  resources: [
    { kind: 'mutex', id: 'meja', label: 'Kunci Meja' },
    { kind: 'condition', id: 'lampu', mutex: 'meja', label: 'Lampu Sinyal' },
  ],
  availableTools: ['condition'],
  scheduler: { kind: 'random', cores: 2 },
  tutorialSeed: 10,
  maxTicks: 500,
  batteryTicks: LEVEL_1_4_BATTERY_TICKS,
  goal: {
    target: { variable: 'terkirim', value: TOTAL_ITEMS },
    invariant: (snap) => {
      const terkirim = snap.sharedVars['terkirim'];
      if (terkirim !== TOTAL_ITEMS) {
        return {
          ok: false,
          message: `Terkirim ${terkirim}, seharusnya ${TOTAL_ITEMS}.`,
        };
      }
      const barang = snap.sharedVars['barang'];
      if (barang !== 0) {
        return {
          ok: false,
          message: `Sisa barang di kotak ${barang}, seharusnya 0.`,
        };
      }
      const left = snap.threads.find((t) => t.id === 'P')?.registers['n'];
      if (left === undefined || left < 0) {
        return {
          ok: false,
          message:
            'Pengepak bangun saat barang belum cukup 3. Lampu harus menyala ' +
            'SESUDAH barang cukup.',
        };
      }
      if (snap.busyWaitTicks > LEVEL_1_4_BUSY_WAIT_LIMIT) {
        return {
          ok: false,
          message:
            `Pengepak mengecek kotak ${snap.busyWaitTicks} kali sia-sia ` +
            '(busy waiting) dan baterainya terkuras.',
        };
      }
      return {
        ok: true,
        message: 'Semua barang terkirim dan baterai Pengepak tetap hemat.',
      };
    },
    // PERKIRAAN TANGAN (belum diukur; ukur lalu ganti): perakit 3 x (3 x 21 + 3)
    // = sekitar 198 tick ditambah ekor pengepak, jadi sekitar 210 tick dengan
    // Lampu Sinyal. Total tunggu pengepak sekitar 175.
    stars: { fast: 260, lowWait: 260 },
  },
};