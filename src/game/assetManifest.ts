import type { SheetSpec } from './spriteSheet';

/**
 * Folder aset relatif terhadap halaman. Vite menyajikan public/ di akar situs,
 * dan jalur relatif tetap benar bila situs dipasang di sub-folder.
 */
export const ASSET_BASE_PATH = 'assets';

/** Spritesheet Kenney Tiny Factory (192x176, 12x11 ubin 16x16, tanpa jarak). */
export const TINY_FACTORY: SheetSpec = {
  key: 'tiny-factory',
  sourceKey: 'tiny-factory-src',
  path: 'world/tiny-factory.png',
  frameSize: 16,
  columns: 12,
  rows: 11,
  scale: 4,
};

/** Latar layar arena; dipasang memenuhi kanvas tanpa nearest-neighbor. */
export const ARENA_BACKGROUND = {
  key: 'bg-arena',
  path: 'world/bg-arena.png',
} as const;

/** Gambar arena aula Level 1-3 (latar, kolom pijakan, gerbang). */
export const HALL_ART = {
  background: { key: 'bg-level-1-3', path: 'world/bg-level-1-3.jpg' },
  column: { key: 'hall-slots', path: 'world/hall-slots.png' },
  gate: { key: 'hall-gate', path: 'world/hall-gate.png' },
} as const;
/**
 * Offset tiga lampu gerbang Kartu Akses dari PUSAT sprite gerbang, dalam piksel
 * berkas asli (440x638). Diturunkan dari layout 1-3: lampu di (766, 800, 834,
 * y 241) untuk gerbang berpusat (800, 352) pada skala 0.502.
 */
const GATE_LAMP_DY = -221;

/** Posisi lampu relatif terhadap pusat gerbang untuk `count` lampu (1 sampai 3). */
export function gateLampOffsets(count: number): { dx: number; dy: number }[] {
  if (count <= 1) return [{ dx: -1, dy: GATE_LAMP_DY }];
  if (count === 2) {
    return [
      { dx: -35, dy: GATE_LAMP_DY },
      { dx: 33, dy: GATE_LAMP_DY },
    ];
  }
  return [
    { dx: -69, dy: GATE_LAMP_DY },
    { dx: -1, dy: GATE_LAMP_DY },
    { dx: 67, dy: GATE_LAMP_DY },
  ];
}
/**
 * Deretan frame berukuran seragam tetapi tidak harus persegi (lengan robot
 * Level 1-4). Dimuat apa adanya lewat load.spritesheet, tanpa pembesaran.
 */
export interface StripSpec {
  key: string;
  /** Jalur relatif terhadap public/assets. */
  path: string;
  frameWidth: number;
  frameHeight: number;
  /** Jumlah frame (satu baris). */
  frames: number;
}

/** Gambar tunggal yang dimuat apa adanya dan dipasang pada skala 1:1. */
export interface PictureSpec {
  key: string;
  /** Jalur relatif terhadap public/assets. */
  path: string;
  width: number;
  height: number;
}

/**
 * Aset Level 1-4 (Lampu Sinyal). Ukuran harus sama dengan berkas aslinya
 * (dicek tes manifest); layout memakai ukuran ini untuk validasi posisi.
 */
export const DESK_ART: {
  assembler: StripSpec;
  packer: StripSpec;
  signalBox: PictureSpec;
  lampRed: PictureSpec;
  lampGreen: PictureSpec;
  storage: PictureSpec;
  tunnel: PictureSpec;
} = {
  assembler: {
    key: 'desk-assembler',
    path: 'world/arm-assembler-sheet.png',
    frameWidth: 120,
    frameHeight: 131,
    frames: 5,
  },
  packer: {
    key: 'desk-packer',
    path: 'world/arm-packer-sheet.png',
    frameWidth: 100,
    frameHeight: 117,
    frames: 5,
  },
  signalBox: {
    key: 'desk-signal-box',
    path: 'world/signal-box.png',
    width: 169,
    height: 248,
  },
  lampRed: {
    key: 'desk-lamp-red',
    path: 'world/signal-lamp-red.png',
    width: 36,
    height: 44,
  },
  lampGreen: {
    key: 'desk-lamp-green',
    path: 'world/signal-lamp-green.png',
    width: 36,
    height: 44,
  },
  storage: {
    key: 'desk-storage',
    path: 'world/storage-rack.png',
    width: 161,
    height: 136,
  },
    tunnel: {
    key: 'desk-tunnel',
    path: 'world/tunnel.png',
    width: 130,
    height: 96,
  },
};

/** Spritesheet robot & latar papan untuk Level 2-2 & 2-4. */
export const BOARD_ART: {
  reader: StripSpec;
  writer: StripSpec;
  panel: PictureSpec;
} = {
  reader: {
    key: 'board-reader',
    path: 'world/pembaca.png',
    frameWidth: 72,
    frameHeight: 72,
    frames: 4,
  },
  writer: {
    key: 'board-writer',
    path: 'world/penulis.png',
    frameWidth: 72,
    frameHeight: 72,
    frames: 4,
  },
  panel: {
    key: 'board-panel',
    path: 'world/papan-pengumuman.png',
    width: 1376,
    height: 768,
  },
};

/** Spritesheet lengan Level 1-4 dan robot papan yang dimuat Preloader. */
export const DESK_STRIPS: readonly StripSpec[] = [
  DESK_ART.assembler,
  DESK_ART.packer,
  BOARD_ART.reader,
  BOARD_ART.writer,
];

/** Gambar tunggal robot R1..R8 Level 1-5 (FlowArena). */
export const FLOW_ROBOT_ART: Readonly<Record<string, PictureSpec>> = {
  R1: { key: 'flow-r1', path: 'world/r1.png', width: 64, height: 74 },
  R2: { key: 'flow-r2', path: 'world/r2.png', width: 64, height: 81 },
  R3: { key: 'flow-r3', path: 'world/r3.png', width: 64, height: 74 },
  R4: { key: 'flow-r4', path: 'world/r4.png', width: 64, height: 74 },
  R5: { key: 'flow-r5', path: 'world/r5.png', width: 64, height: 77 },
  R6: { key: 'flow-r6', path: 'world/r6.png', width: 64, height: 77 },
  R7: { key: 'flow-r7', path: 'world/r7.png', width: 64, height: 77 },
  R8: { key: 'flow-r8', path: 'world/r8.png', width: 64, height: 77 },
};

/** Gambar tunggal Level 1-4, papan Level 2-2, dan robot Level 1-5 yang dimuat Preloader. */
export const DESK_PICTURES: readonly PictureSpec[] = [
  DESK_ART.signalBox,
  DESK_ART.lampRed,
  DESK_ART.lampGreen,
  DESK_ART.storage,
  DESK_ART.tunnel,
  BOARD_ART.panel,
  ...Object.values(FLOW_ROBOT_ART),
];
/** Ukuran kotak sinyal setelah diskala (skala bawaan 1). */
export function scaledSignalBox(scale = 1): { width: number; height: number } {
  return {
    width: DESK_ART.signalBox.width * scale,
    height: DESK_ART.signalBox.height * scale,
  };
}
/** Gambar arena ban berjalan Level 2-1. */
export const BELT_ART = {
  belt: {
    key: 'belt-level-2-1',
    path: 'world/ban-lvl-2-1.png',
    width: 1456,
    height: 720,
  },
} as const;

/** Semua spritesheet yang dimuat Preloader. */
export const SHEETS: readonly SheetSpec[] = [TINY_FACTORY];

/** Gambar tunggal yang dibesarkan menjadi satu tekstur (mis. ubin jalan). */
export interface ImageSpec {
  key: string;
  sourceKey: string;
  /** Jalur relatif terhadap public/assets. */
  path: string;
  /** Pembesaran bulat (nearest-neighbor). */
  scale: number;
}

/**
 * Skala ubin jalan. Bila diubah, ROAD di theme.ts (unit, width, corner)
 * dan layout jalan (kelipatan unit) harus disesuaikan.
 */
const ROAD_SCALE = 2;

/** Jalan lurus mendatar 16x32 px; jalan tegak = diputar 90 derajat. */
export const ROAD_STRAIGHT: ImageSpec = {
  key: 'road-straight',
  sourceKey: 'road-straight-src',
  path: 'world/road-straight.png',
  scale: ROAD_SCALE,
};

/** Sudut kanan-atas 48x48 px; tiga sudut lain lewat flip. */
export const ROAD_CURVE: ImageSpec = {
  key: 'road-curve',
  sourceKey: 'road-curve-src',
  path: 'world/road-curve.png',
  scale: ROAD_SCALE,
};
/** Bingkai Area Kritis Level 1-5 (318x715, tanpa pembesaran). */
export const CRITICAL_ART: ImageSpec = {
  key: 'critical-area',
  sourceKey: 'critical-area-src',
  path: 'world/area-kritis.png',
  scale: 1,
};
/**
 * Sprite robot gambar sendiri untuk RobotView (Level 1-1 dan 1-2). Gambar
 * sudah setinggi 64 px, jadi dimuat apa adanya (scale 1) dan dikecilkan di
 * RobotView lewat ROBOT_SPRITE.customScale.
 */
export const ROBOT_IMAGE_BLUE: ImageSpec = {
  key: 'robot-biru',
  sourceKey: 'robot-biru-src',
  path: 'world/robot-biru.png',
  scale: 1,
};

export const ROBOT_IMAGE_RED: ImageSpec = {
  key: 'robot-merah',
  sourceKey: 'robot-merah-src',
  path: 'world/robot-merah.png',
  scale: 1,
};


/** Aset Level 2-3: lima teknisi, meja bundar, dan kunci inggris. */
export const TECHNICIAN_ART: readonly ImageSpec[] = [
  {
    key: 'teknisi-1',
    sourceKey: 'teknisi-1-src',
    path: 'world/teknisi-1.png',
    scale: 1,
  },
  {
    key: 'teknisi-2',
    sourceKey: 'teknisi-2-src',
    path: 'world/teknisi-2.png',
    scale: 1,
  },
  {
    key: 'teknisi-3',
    sourceKey: 'teknisi-3-src',
    path: 'world/teknisi-3.png',
    scale: 1,
  },
  {
    key: 'teknisi-4',
    sourceKey: 'teknisi-4-src',
    path: 'world/teknisi-4.png',
    scale: 1,
  },
  {
    key: 'teknisi-5',
    sourceKey: 'teknisi-5-src',
    path: 'world/teknisi-5.png',
    scale: 1,
  },
  {
    key: 'meja-bundar',
    sourceKey: 'meja-bundar-src',
    path: 'world/meja-bundar.png',
    scale: 1,
  },
  {
    key: 'kunci-inggris',
    sourceKey: 'kunci-inggris-src',
    path: 'world/kunci-inggris.png',
    scale: 1,
  },
];

export const IMAGES: readonly ImageSpec[] = [
  ROAD_STRAIGHT,
  ROAD_CURVE,
  CRITICAL_ART,
  ROBOT_IMAGE_BLUE,
  ROBOT_IMAGE_RED,
  ...TECHNICIAN_ART,
];


/** Berkas lain yang wajib ada (dicek tes manifest). */
export const EXTRA_FILES: readonly string[] = [
  'world/tiny-factory-license.txt',
  'world/road-straight.png',
  'world/road-curve.png',
  CRITICAL_ART.path,
  ROBOT_IMAGE_BLUE.path,
  ROBOT_IMAGE_RED.path,
  ARENA_BACKGROUND.path,
  HALL_ART.background.path,
  HALL_ART.column.path,
  HALL_ART.gate.path,
  BELT_ART.belt.path,
  ...DESK_STRIPS.map((strip) => strip.path),
  ...DESK_PICTURES.map((picture) => picture.path),
  ...TECHNICIAN_ART.map((image) => image.path),
];

/** Kunci tekstur lantai arena yang dibakar sekali oleh FloorView. */
export const FLOOR_TEXTURE_KEY = 'arena-floor';

/**
 * Nomor frame TINY_FACTORY yang sudah dipakai (peta: docs/tiny-factory-frames.png).
 * Tambahkan di sini saat tugas aset berikutnya memakai frame baru.
 */
export const TINY_FRAMES = {
  floorBase: 3,
  floorDebris: 32,
  iconWork: 122,
  iconCompute: 114,
  iconTransfer: 130,
  crate: 73,
} as const;

/** Satu dari tiap sekian ubin lantai memakai variasi berserpihan. */
export const FLOOR_DEBRIS_EVERY = 6;

/**
 * Frame robot menurut urutan thread: biru, merah, hijau, oranye (mesin kecil
 * bermuka layar). Berulang bila robot lebih dari empat (Level 1-3: 8 robot).
 */
export const ROBOT_FRAMES: readonly number[] = [111, 75, 99, 87];

export function robotFrameFor(index: number): number {
  const total = ROBOT_FRAMES.length;
  return ROBOT_FRAMES[((index % total) + total) % total] ?? 0;
}

/**
 * Sprite robot gambar sendiri menurut nomor frame Tiny Factory yang diganti
 * (frame urutan robot 1 dan 2 di ROBOT_FRAMES). Robot dengan frame lain tetap
 * memakai Tiny Factory. Dipakai RobotView (arena loop Level 1-1 dan 1-2).
 */
export const CUSTOM_ROBOT_SPRITES: Partial<Record<number, string>> = {
  [ROBOT_FRAMES[0] ?? 111]: ROBOT_IMAGE_BLUE.key,
  [ROBOT_FRAMES[1] ?? 75]: ROBOT_IMAGE_RED.key,
};
