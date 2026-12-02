/** Kelompok kredit: library/teknologi atau aset/suara. */
export type CreditKind = 'teknologi' | 'aset';

/** Satu entri kredit aset atau library. */
export interface AssetCredit {
  name: string;
  source: string;
  license: string;
  kind: CreditKind;
}

/**
 * Daftar kredit untuk layar Pengaturan (S10). Tambahkan baris di sini setiap
 * ada aset atau library baru, bersamaan dengan docs/ASSETS.md dan README
 * bagian Kredit (CLAUDE.md bagian 8). Entri Kenney menunggu U-070; verifikasi
 * lisensi di halaman paket saat mengunduh.
 */
export const ASSET_CREDITS: readonly AssetCredit[] = [
  { name: 'React 19.1.0 + React DOM', source: 'react.dev', license: 'MIT', kind: 'teknologi' },
  { name: 'TypeScript 5.7.3 (strict)', source: 'typescriptlang.org', license: 'Apache-2.0', kind: 'teknologi' },
  { name: 'Phaser 3.90.0 (game engine)', source: 'phaser.io', license: 'MIT', kind: 'teknologi' },
  { name: 'Vite 6.3.2 (build tool)', source: 'vite.dev', license: 'MIT', kind: 'teknologi' },
  { name: 'Tailwind CSS 4.3.3 + @tailwindcss/vite', source: 'tailwindcss.com', license: 'MIT', kind: 'teknologi' },
  { name: 'Vitest 3.2.6 (testing)', source: 'vitest.dev', license: 'MIT', kind: 'teknologi' },
  { name: 'ESLint 9.25.1 + @vitejs/plugin-react 4.4.1', source: 'eslint.org · github.com/vitejs/vite-plugin-react', license: 'MIT', kind: 'teknologi' },
  {
    name: 'Template phaserjs/template-react-ts',
    source: 'github.com/phaserjs/template-react-ts',
    license: 'MIT',
    kind: 'teknologi',
  },
  {
    name: 'Kenney: Tiny Factory (dunia permainan)',
    source: 'kenney.nl',
    license: 'CC0',
    kind: 'aset',
  },
  {
    name: 'Efek suara dan musik latar',
    source: '[LAYANAN] (dihasilkan dengan AI, 29 Okt 2026)',
    license: 'Sesuai ketentuan layanan',
    kind: 'aset',
  },
];

export const ICON_NOTE = 'Ikon antarmuka dibuat oleh tim.';

export const GENERATOR_NOTE =
  'Potret, logo, dan latar Beranda dibuat dengan bantuan generator gambar (ChatGPT, OpenAI); latar potret dan logo dihapus dengan Photoroom.';

/** Ganti dengan nama enam anggota tim. */
export const TEAM_MEMBERS: readonly string[] = [
  'Widad',
  'Aldi',
  'Azka',
  'Rifarel',
  'Fikri',
];
