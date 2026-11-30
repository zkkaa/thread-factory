import { describe, expect, it } from 'vitest';
import type { PlacedTool } from '../../engine/tools';
import { describeSide, sideBadge, sideTitle } from '../comparePanel';

const mutex = (spans: { start: number; end: number }[]): PlacedTool => ({
  id: 'm1',
  kind: 'mutex',
  mutex: 'm',
  spans: spans.map((s) => ({ thread: 'A', ...s })),
});

describe('describeSide', () => {
  it('tanpa alat berarti tanpa pengaman', () => {
    expect(describeSide([])).toBe('tanpa pengaman');
  });

  it('mutex tanpa rentang (belum terpasang) dianggap tanpa pengaman', () => {
    expect(describeSide([mutex([])])).toBe('tanpa pengaman');
  });

  it('pintu keluar ditulis sebagai slot end + 1', () => {
    expect(describeSide([mutex([{ start: 1, end: 3 }])])).toBe(
      'pintu slot 1 sampai 4',
    );
  });

  it('rentang sama untuk beberapa robot hanya ditulis sekali', () => {
    const tool: PlacedTool = {
      id: 'm1',
      kind: 'mutex',
      mutex: 'm',
      spans: [
        { thread: 'A', start: 1, end: 3 },
        { thread: 'B', start: 1, end: 3 },
      ],
    };
    expect(describeSide([tool])).toBe('pintu slot 1 sampai 4');
  });

  it('rentang berbeda antar robot digabung dengan "dan"', () => {
    const tool: PlacedTool = {
      id: 'm1',
      kind: 'mutex',
      mutex: 'm',
      spans: [
        { thread: 'A', start: 0, end: 3 },
        { thread: 'B', start: 1, end: 3 },
      ],
    };
    expect(describeSide([tool])).toBe(
      'pintu slot 0 sampai 4 dan slot 1 sampai 4',
    );
  });

  it('semaphore menyebut nilai awalnya', () => {
    const tool: PlacedTool = {
      id: 's1',
      kind: 'semaphore',
      sem: 'kartu',
      value: 3,
      spans: [{ thread: 'A', start: 1, end: 2 }],
    };
    expect(describeSide([tool])).toBe('Kartu Akses 3 (slot 1 sampai 3)');
  });

  it('lampu sinyal selalu disebut', () => {
    const tool: PlacedTool = {
      id: 'c1',
      kind: 'condition',
      cond: 'c',
      mutex: 'm',
      waiter: { thread: 'P', index: 0 },
      signaler: { thread: 'R', slot: 1 },
      spans: [],
    };
    expect(describeSide([tool])).toBe('Lampu Sinyal');
  });
});

describe('sideTitle', () => {
  it('memberi awalan label sisi', () => {
    expect(sideTitle('B', [mutex([{ start: 1, end: 3 }])])).toBe(
      'B: pintu slot 1 sampai 4',
    );
    expect(sideTitle('A', [])).toBe('A: tanpa pengaman');
  });
});

describe('sideBadge', () => {
  it('null selama belum selesai', () => {
    expect(sideBadge(null)).toBeNull();
  });

  it('benar dan salah punya ikon dan teks', () => {
    expect(sideBadge(true)).toEqual({ text: 'BENAR', icon: '✓' });
    expect(sideBadge(false)).toEqual({ text: 'SALAH', icon: '✗' });
  });
});
