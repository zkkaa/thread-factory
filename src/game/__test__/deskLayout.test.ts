import { describe, expect, it } from 'vitest';
import { level1_4 } from '../../levels/module1/level-1-4';
import { getLayout } from '../layouts';
import { layout1_4 } from '../layouts/level-1-4.layout';
import type { DeskArt, DeskLayout } from '../layouts/types';
import { validateLayout } from '../layouts/validate';
import { validateDeskLayout } from '../layouts/validateDesk';

function withChange(change: Partial<DeskLayout>): DeskLayout {
  return { ...layout1_4, ...change };
}

function artOf(): DeskArt {
  const art = layout1_4.art;
  if (art === undefined) throw new Error('layout1_4 harus punya art');
  return art;
}

function withArt(change: Partial<DeskArt>): DeskLayout {
  return withChange({ art: { ...artOf(), ...change } });
}

describe('layout meja Level 1-4 (T-092)', () => {
  it('terdaftar di registri dan berjenis table', () => {
    const layout = getLayout('1-4');
    expect(layout?.kind).toBe('desk');
    expect(layout?.id).toBe(level1_4.layoutId);
  });

  it('sah terhadap level 1-4', () => {
    expect(validateDeskLayout(layout1_4, level1_4)).toEqual([]);
    expect(validateLayout(layout1_4, level1_4)).toEqual([]);
  });

  it('menolak id layout yang tidak cocok', () => {
    const errors = validateDeskLayout(withChange({ id: 'x' }), level1_4);
    expect(errors.join(' ')).toMatch(/layoutId/);
  });

  it('menolak thread perakit atau pengepak yang tidak ada', () => {
    expect(
      validateDeskLayout(withChange({ packerId: 'Z' }), level1_4).join(' '),
    ).toMatch(/pengepak "Z"/);
    expect(
      validateDeskLayout(withChange({ assemblerId: 'Z' }), level1_4).join(' '),
    ).toMatch(/perakit "Z"/);
  });

  it('menolak perakit dan pengepak yang sama', () => {
    const errors = validateDeskLayout(withChange({ packerId: 'A' }), level1_4);
    expect(errors.join(' ')).toMatch(/tidak boleh thread yang sama/);
  });

  it('menolak zona di luar area aman HUD', () => {
    const errors = validateDeskLayout(
      withChange({ workZone: { x: 0, y: 0, width: 200, height: 200 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/area aman HUD/);
  });

  it('menolak zona yang bertumpuk', () => {
    const errors = validateDeskLayout(
      withChange({ table: { x: 400, y: 250, width: 240, height: 150 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/bertumpuk/);
  });

  it('menolak titik robot di luar zonanya', () => {
    const errors = validateDeskLayout(
      withChange({ packerSpot: { x: 500, y: 300 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/titik pengepak di luar zonanya/);
  });

  it('menolak meter baterai di luar zona pengepak', () => {
    const errors = validateDeskLayout(
      withChange({ battery: { x: 500, y: 300 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/meter baterai/);
  });
});

describe('gambar meja Level 1-4 (U-078)', () => {
  it('layout 1-4 memakai gambar dan sah', () => {
    expect(layout1_4.art).toBeDefined();
    expect(validateDeskLayout(withArt({}), level1_4)).toEqual([]);
  });

  it('tanpa gambar layout tetap sah (placeholder geometris)', () => {
    const plain = withChange({ art: undefined });
    expect(validateDeskLayout(plain, level1_4)).toEqual([]);
  });

    it('menolak jumlah slot peti yang tidak sesuai kapasitas kotak dan target', () => {
    // Kotak sinyal mengikuti kapasitas 3; rak penyimpanan mengikuti target 9.
    const errors = validateDeskLayout(
      withArt({ boxSlots: artOf().boxSlots.slice(0, 2) }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/slot peti kotak 2, target 3/);
    const storage = validateDeskLayout(
      withArt({ storageSlots: artOf().storageSlots.slice(0, 1) }),
      level1_4,
    );
    expect(storage.join(' ')).toMatch(/slot peti penyimpanan 1, target 9/);
  });

  it('menolak slot peti di luar kotak atau tidak berurutan', () => {
    const outside = validateDeskLayout(
      withArt({
        boxSlots: [
          { x: 690, y: 346 },
          { x: 690, y: 298 },
          { x: 100, y: 250 },
        ],
      }),
      level1_4,
    );
    expect(outside.join(' ')).toMatch(/slot peti kotak di luar kotak sinyal/);

    const reversed = validateDeskLayout(
      withArt({ boxSlots: [...artOf().boxSlots].reverse() }),
      level1_4,
    );
    expect(reversed.join(' ')).toMatch(/berurut dari bawah ke atas/);

    const storage = validateDeskLayout(
      withArt({ storageSlots: [...artOf().storageSlots].reverse() }),
      level1_4,
    );
    expect(storage.join(' ')).toMatch(/berurut dari kiri ke kanan/);
  });

  it('menolak gambar di luar area aman HUD', () => {
    const errors = validateDeskLayout(
      withArt({ storage: { x: 1200, y: 259 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/gambar penyimpanan di luar area aman HUD/);
  });

  it('menolak gambar yang menyentuh dok toolbox', () => {
    const errors = validateDeskLayout(
      withArt({ signalBox: { x: 770, y: 500 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/gambar kotak sinyal menyentuh dok toolbox/);
  });

  it('menolak gambar yang bertumpuk', () => {
    const errors = validateDeskLayout(
      withArt({ packer: { x: 700, y: 266 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(
      /gambar kotak sinyal dan gambar pengepak bertumpuk/,
    );
  });

  it('menolak sabuk yang tidak membentang dari perakit sampai penyimpanan', () => {
    const errors = validateDeskLayout(
      withArt({ conveyor: { x: 350, y: 317, width: 400, height: 50 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/sabuk harus membentang/);
  });

  it('menolak lampu yang tidak berada di atas kotak sinyal', () => {
    const errors = validateDeskLayout(
      withChange({ lamp: { x: 900, y: 152 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/lampu sinyal harus berada di atas kotak/);
  });
    it('menolak terowongan yang tidak di ujung kiri sabuk', () => {
    const errors = validateDeskLayout(
      withArt({ tunnel: { x: 600, y: 294 } }),
      level1_4,
    );
    expect(errors.join(' ')).toMatch(/terowongan/);
  });
});