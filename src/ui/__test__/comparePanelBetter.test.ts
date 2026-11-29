import { describe, expect, it } from 'vitest';
import { describeBetter, resultBetter, wrongSidesLabel } from '../comparePanel';

describe('wrongSidesLabel', () => {
  it('menyebut sisi yang salah', () => {
    expect(wrongSidesLabel(false, true)).toBe('A salah');
    expect(wrongSidesLabel(true, false)).toBe('B salah');
    expect(wrongSidesLabel(false, false)).toBe('A dan B salah');
  });

  it('null bila tidak ada yang salah atau belum selesai', () => {
    expect(wrongSidesLabel(true, true)).toBeNull();
    expect(wrongSidesLabel(null, null)).toBeNull();
  });
});

describe('describeBetter dengan tidak-dinilai', () => {
  it('menulis alasan bila hasil diketahui', () => {
    expect(describeBetter('tidak-dinilai', false, true)).toBe(
      'Tidak dinilai (A salah)',
    );
    expect(describeBetter('tidak-dinilai', false, false)).toBe(
      'Tidak dinilai (A dan B salah)',
    );
  });

  it('tanpa alasan bila hasil tidak diberikan', () => {
    expect(describeBetter('tidak-dinilai')).toBe('Tidak dinilai');
  });

  it('nilai lain tidak berubah', () => {
    expect(describeBetter('A', false, true)).toBe('A lebih baik');
    expect(describeBetter('sama', false, true)).toBe('Sama');
  });
});

describe('resultBetter', () => {
  it('menunjuk sisi yang benar bila hanya satu', () => {
    expect(resultBetter(false, true)).toBe('B (hasilnya benar)');
    expect(resultBetter(true, false)).toBe('A (hasilnya benar)');
  });

  it('strip bila sama atau belum selesai', () => {
    expect(resultBetter(true, true)).toBe('-');
    expect(resultBetter(false, false)).toBe('-');
    expect(resultBetter(null, true)).toBe('-');
  });
});
