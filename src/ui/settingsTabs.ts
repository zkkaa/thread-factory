import type { TabDef } from './catatan';

export type SettingsTabId = 'umum' | 'skor' | 'tim' | 'tools';

export const DEFAULT_SETTINGS_TAB: SettingsTabId = 'umum';

export const SETTINGS_TABS: readonly TabDef<SettingsTabId>[] = [
  { id: 'umum', label: 'Umum', glyph: 'speaker', color: 'bg-sun-400' },
  { id: 'skor', label: 'Papan Skor', glyph: 'trophy', color: 'bg-[#b99be8]' },
  {
    id: 'tim',
    label: 'Tim Pengembang',
    glyph: 'robot',
    color: 'bg-[#b5c98a]',
  },
  { id: 'tools', label: 'Tools', glyph: 'gear', color: 'bg-[#bfe6f2]' },
];

/** Ucapan Pak Mandor di gelembung, menurut tab yang sedang dibuka. */
export function mandorSays(tab: SettingsTabId, volumePercent: number): string {
  switch (tab) {
    case 'umum':
      return volumePercent === 0
        ? 'Suaranya dimatikan? Sepi amat!'
        : 'Atur suara dan mode demo di sini, ya!';
    case 'skor':
      return 'Ini rekor terbaikmu. Berani memecahkannya?';
    case 'tim':
      return 'Kenalan dulu sama tim di balik pabrik ini!';
    case 'tools':
      return 'Terima kasih untuk semua teknologi dan aset yang membantu pabrik ini!';
  }
}
