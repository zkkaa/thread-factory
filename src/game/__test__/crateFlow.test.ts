import { describe, expect, it } from 'vitest';
import { buildEngineConfig } from '../../controller/buildEngineConfig';
import { Engine } from '../../engine/engine';
import type { PlacedConditionTool } from '../../engine/tools';
import {
  LEVEL_1_4_ASSEMBLER_PROGRAM,
  level1_4,
} from '../../levels/module1/level-1-4';
import {
  crateCounts,
  deskBoxSpec,
  deskFlowPoints,
  diffCrates,
  type CrateCounts,
  type CrateMove,
} from '../crateFlow';
import { layout1_4 } from '../layouts/level-1-4.layout';

const at = (box: number, shipped = 0): CrateCounts => ({ box, shipped });

describe('diffCrates', () => {
  it('tidak ada perubahan: tidak ada gerakan', () => {
    expect(diffCrates(at(2, 3), at(2, 3), 3)).toEqual([]);
  });

  it('barang bertambah satu: satu peti masuk ke slot berikutnya', () => {
    expect(diffCrates(at(1), at(2), 3)).toEqual([
      { kind: 'enter', slot: 1, order: 0 },
    ]);
  });

  it('beberapa tick sekaligus: peti masuk berurutan', () => {
    expect(diffCrates(at(0), at(3), 3).map((m) => m.order)).toEqual([0, 1, 2]);
  });

  it('kotak dikosongkan: peti keluar dari bawah ke atas, satu per satu', () => {
    expect(diffCrates(at(3), at(0), 3)).toEqual([
      { kind: 'toPacker', slot: 0, order: 0 },
      { kind: 'toPacker', slot: 1, order: 1 },
      { kind: 'toPacker', slot: 2, order: 2 },
    ]);
  });

  it('barang terkirim bertambah: peti masuk slot rak berikutnya', () => {
    expect(diffCrates(at(0, 3), at(0, 6), 3)).toEqual([
      { kind: 'toStorage', slot: 3, order: 0 },
      { kind: 'toStorage', slot: 4, order: 1 },
      { kind: 'toStorage', slot: 5, order: 2 },
    ]);
  });

  it('gerakan ke pengepak dicantumkan sebelum gerakan ke rak', () => {
    const kinds = diffCrates(at(3, 0), at(0, 3), 3).map((m) => m.kind);
    expect(kinds.indexOf('toPacker')).toBeLessThan(kinds.indexOf('toStorage'));
  });

  it('dibatasi jumlah slot kotak', () => {
    expect(diffCrates(at(0), at(9), 3)).toHaveLength(3);
  });
});

describe('deskBoxSpec dan crateCounts', () => {
  it('Level 1-4: kotak berisi variabel barang berkapasitas 3', () => {
    expect(deskBoxSpec(level1_4, 'P')).toEqual({
      variable: 'barang',
      capacity: 3,
    });
  });

  it('jumlah dibatasi 0..maksimum', () => {
    const box = { variable: 'barang', capacity: 3 };
    const shipped = { variable: 'terkirim', target: 9 };
    expect(crateCounts({ barang: 7, terkirim: 20 }, box, shipped)).toEqual({
      box: 3,
      shipped: 9,
    });
    expect(crateCounts({ barang: -2 }, box, shipped)).toEqual({
      box: 0,
      shipped: 0,
    });
  });
});

describe('deskFlowPoints', () => {
  it('muncul di terowongan, berhenti di capit perakit, lalu ke pengepak', () => {
    const art = layout1_4.art;
    if (art === undefined) throw new Error('layout 1-4 harus punya art');
    const points = deskFlowPoints(art);
    expect(points.beltY).toBe(art.conveyor.y + art.conveyor.height / 2);
    const tunnel = art.tunnel;
    if (tunnel === undefined) throw new Error('layout 1-4 harus punya terowongan');
    expect(points.spawn.x).toBeGreaterThan(tunnel.x);
    expect(points.spawn.x).toBeLessThan(art.assembler.x);
    expect(points.grip.x).toBeGreaterThan(art.assembler.x);
    expect(points.grip.x).toBeLessThan(art.signalBox.x);
    expect(points.pickup.x).toBeLessThan(art.storage.x);
    expect(points.grip.x).toBeLessThan(points.pickup.x);
  });
});

describe('aliran peti pada simulasi sebenarnya (seed 10, dengan Lampu Sinyal)', () => {
  it('9 peti masuk kotak, 9 keluar ke pengepak, 9 masuk rak; kotak tidak melebihi 3', () => {
    const lamp: PlacedConditionTool = {
      id: 'condition:lampu',
      kind: 'condition',
      cond: 'lampu',
      mutex: 'meja',
      waiter: { thread: 'P', index: 0 },
      signaler: { thread: 'A', slot: LEVEL_1_4_ASSEMBLER_PROGRAM.length },
      spans: [],
    };
    const box = deskBoxSpec(level1_4, 'P');
    const shipped = {
      variable: level1_4.goal.target.variable,
      target: level1_4.goal.target.value,
    };
    const engine = new Engine();
    engine.load(buildEngineConfig(level1_4, [lamp]), 10);

    let counts = crateCounts(engine.getSnapshot().sharedVars, box, shipped);
    const moves: CrateMove[] = [];
    while (!engine.isFinished) {
      engine.step();
      const next = crateCounts(engine.getSnapshot().sharedVars, box, shipped);
      expect(next.box).toBeLessThanOrEqual(3);
      moves.push(...diffCrates(counts, next, 3));
      counts = next;
    }
    const count = (kind: CrateMove['kind']) =>
      moves.filter((move) => move.kind === kind).length;
    expect(count('enter')).toBe(9);
    expect(count('toPacker')).toBe(9);
    expect(count('toStorage')).toBe(9);
  });
});