import { describe, expect, it } from 'vitest';
import {
  cyclePeriod,
  toRealSlot,
  toVisibleSlot,
  visibleSlots,
} from '../conditionSlots';

const ONE = ['WORK', 'READ', 'COMPUTE', 'WRITE'];

describe('conditionSlots', () => {
  it('program yang berulang tiga kali: siklusnya 4 instruksi', () => {
    const ops = [...ONE, ...ONE, ...ONE];
    expect(cyclePeriod(ops)).toBe(4);
    expect(visibleSlots(ops)).toEqual({ period: 4, offset: 8, ops: ONE });
  });

  it('program yang tidak berulang tampil utuh', () => {
    expect(cyclePeriod(ONE)).toBe(4);
    expect(visibleSlots(ONE)).toEqual({ period: 4, offset: 0, ops: ONE });
    expect(cyclePeriod(['WORK', 'READ', 'WRITE'])).toBe(3);
  });

  it('slot tampilan 4 menjadi slot nyata 12 pada tiga gelombang', () => {
    const { offset } = visibleSlots([...ONE, ...ONE, ...ONE]);
    expect(toRealSlot(0, offset)).toBe(8);
    expect(toRealSlot(4, offset)).toBe(12);
  });

  it('slot nyata kembali ke slot tampilan dan dibatasi 0..siklus', () => {
    expect(toVisibleSlot(12, 8, 4)).toBe(4);
    expect(toVisibleSlot(9, 8, 4)).toBe(1);
    expect(toVisibleSlot(3, 8, 4)).toBe(0);
  });

  it('program kosong tidak melempar error', () => {
    expect(cyclePeriod([])).toBe(0);
  });
});