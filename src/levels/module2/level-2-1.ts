import type { Instruction, ThreadDef } from '../../engine/types';
import type { LevelDefinition } from '../types';

export const LEVEL_2_1_ITEMS_PER_ROBOT = 4;
export const LEVEL_2_1_PRODUCERS = 2;
export const LEVEL_2_1_CONSUMERS = 2;
/** Total barang yang harus lewat ban. */
export const LEVEL_2_1_TOTAL_ITEMS =
  LEVEL_2_1_PRODUCERS * LEVEL_2_1_ITEMS_PER_ROBOT;
export const LEVEL_2_1_CAPACITY = 3;

/** Program asli (tanpa pengaman): producer merakit lalu menaruh, consumer mengambil lalu mengemas. */
export const PRODUCER_PROGRAM: Instruction[] = [
  { op: 'WORK', ticks: 1 },
  { op: 'PUT_ITEM', buffer: 'ban' },
];
export const CONSUMER_PROGRAM: Instruction[] = [
  { op: 'TAKE_ITEM', buffer: 'ban' },
  { op: 'WORK', ticks: 1 },
];

function makeThreads(
  prefix: string,
  label: string,
  count: number,
  program: Instruction[],
): ThreadDef[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i + 1}`,
    label: `${label} ${i + 1}`,
    program: program.map((ins) => ({ ...ins })),
    repeat: LEVEL_2_1_ITEMS_PER_ROBOT,
  }));
}

export const LEVEL_2_1_THREADS: ThreadDef[] = [
  ...makeThreads('P', 'Perakit', LEVEL_2_1_PRODUCERS, PRODUCER_PROGRAM),
  ...makeThreads('C', 'Pengemas', LEVEL_2_1_CONSUMERS, CONSUMER_PROGRAM),
];

/**
 * Level 2-1 (Jalur Barang, Producer-Consumer).
 * Tanpa pengaman, pengemas (consumer) mengambil dari jalur kosong pada tick 1
 * (underflow) karena semua robot langsung berjalan di core terpisah; perakit
 * (producer) menumpuk barang hingga jalur penuh (overflow).
 * Catatan penyederhanaan: PUT_ITEM dan TAKE_ITEM atomik dalam satu tick, jadi
 * mutex pelindung jalur tidak mengubah hasil. Pembatas yang benar adalah
 * semaphore empty dan full.
 * Alat pemain: dua penjaga semaphorePair (Penjaga Slot dan Penjaga Barang),
 * lihat ui/beltTool.ts.
 * Kriteria bintang (goal.stars) tampil di chip Misi dan disebut di intro
 * halaman 2; bila angkanya diubah, ubah keduanya.
 */
export const level2_1: LevelDefinition = {
  id: '2-1',
  module: 2,
  title: 'Jalur Barang',
  intro: [
    {
      mood: 'netral',
      text:
        'Selamat datang di Jalur Barang! Dua perakit menaruh barang, dua ' +
        'pengemas mengambilnya. Jalur ini hanya memuat 3 barang, totalnya 8.',
    },
    {
      mood: 'sedih',
      text:
        'Tanpa aturan, perakit yang terlalu cepat membuat barang jatuh, ' +
        'dan pengemas bisa meraih jalur yang kosong. Misi: 8 barang sampai ' +
        'dengan selamat.',
    },
    {
      mood: 'berpikir',
      text:
        'Ada dua penjaga: Penjaga Slot (ruang kosong) dan Penjaga Barang ' +
        '(barang siap diambil). Pasang keduanya, lalu Run!',
    },
  ],
  hints: [
    'Ada dua masalah: barang jatuh karena jalur penuh, dan pengemas meraih jalur kosong. Tanyakan pada tiap robot: kapan ia seharusnya berhenti dan menunggu?',
    'Perakit harus menunggu kalau jalur penuh. Pengemas harus menunggu kalau belum ada barang di jalur.',
    'Penjaga Slot mulai dari 3 karena jalur punya 3 tempat kosong. Penjaga Barang mulai dari 0 karena jalur masih kosong.',
    'Perakit menunggu dulu sampai ada tempat kosong, baru menaruh barang, lalu memberi kabar bahwa barang sudah ada. Pengemas melakukan hal yang sama dengan arah sebaliknya: menunggu barang, mengambil, lalu memberi kabar bahwa ada tempat kosong. Urutannya tidak boleh terbalik.',
  ],
  concepts: [
    'Producer-Consumer',
    'Bounded buffer',
    'Semaphore empty dan full',
    'Overflow dan underflow',
  ],
  explanation: {
    pass:
      'Jalur Barang aman! Tidak ada barang yang jatuh (overflow) dan tidak ada yang diambil dari jalur kosong ' +
      '(underflow). Penjaga Slot membuat perakit menunggu saat jalur penuh, dan Penjaga Barang ' +
      'membuat pengemas menunggu saat jalur kosong. Robot yang menunggu benar-benar berhenti, ' +
      'tidak sibuk mengecek jalur. Penghitung seperti ini disebut semaphore, dan pola perakit ' +
      'dan pengemas berbagi jalur barang disebut producer-consumer. Catatan: di pabrik sungguhan jalur juga ' +
      'butuh mutex agar tidak disentuh dua robot sekaligus. Di simulasi ini menaruh dan mengambil ' +
      'selesai dalam satu tick, jadi dua semaphore sudah cukup.',
    fail:
      'Jalur Barang belum aman. Mungkin barang masih jatuh karena jalur penuh, pengemas masih meraih jalur ' +
      'kosong, atau robot saling menunggu sampai pekerjaan berhenti. Cek apakah Penjaga Slot ' +
      'dan Penjaga Barang sudah terpasang dua-duanya.',
  },
  resultTitle: {
    pass: 'Bagus! Jalur Barang Lancar!',
    fail: 'Waduh, Barang Jatuh dan Tangan Kosong!',
  },
  layoutId: '2-1',
  threads: LEVEL_2_1_THREADS,
  sharedVars: { barang: 0 },
  buffers: { ban: LEVEL_2_1_CAPACITY },
  resources: [
    {
      kind: 'semaphore',
      id: 'empty',
      initialValue: LEVEL_2_1_CAPACITY,
      label: 'Slot Kosong',
    },
    {
      kind: 'semaphore',
      id: 'full',
      initialValue: 0,
      label: 'Barang Tersedia',
    },
    { kind: 'mutex', id: 'ban-lock', label: 'Kunci Jalur' },
  ],
  availableTools: ['semaphorePair'],
  scheduler: { kind: 'random', cores: 4 },
  tutorialSeed: 10,
  maxTicks: 2000,
  goal: {
    // Placeholder: level ini dinilai dari ban, bukan variabel bersama.
    target: { variable: 'barang', value: 0 },
    invariant: (snap) => {
      const ban = snap.buffers[0];
      if (snap.overflowCount > 0 || snap.underflowCount > 0) {
        return {
          ok: false,
          message: `Overflow ${snap.overflowCount}x, underflow ${snap.underflowCount}x di Jalur Barang.`,
        };
      }
      if (ban === undefined || ban.totalTaken !== LEVEL_2_1_TOTAL_ITEMS) {
        return {
          ok: false,
          message: `Seharusnya ${LEVEL_2_1_TOTAL_ITEMS} barang sampai di pengemas, hasilnya ${ban?.totalTaken ?? 0}.`,
        };
      }
      return {
        ok: true,
        message: 'Semua barang lewat Jalur Barang tanpa jatuh atau meraih kosong.',
      };
    },
    // Diukur pada seed 10 dengan kedua penjaga: 19 tick, total waitTicks 6.
    // Hanya ada satu susunan benar, jadi ★★ dan ★★★ ikut bersama ★; ambang
    // diberi sedikit ruang agar tidak rapuh.
    stars: { fast: 24, lowWait: 12 },
  },
};
