import { describe, expect, it } from 'vitest';
import { buildEngineConfig } from '../../../controller/buildEngineConfig';
import { evaluateLevel } from '../../../controller/evaluateLevel';
import { Engine } from '../../../engine/engine';
import type { PlacedConditionTool } from '../../../engine/tools';
import { LEVEL_1_4_ASSEMBLER_PROGRAM, level1_4 } from '../level-1-4';

const LAST_SLOT = LEVEL_1_4_ASSEMBLER_PROGRAM.length;

function lamp(slot: number): PlacedConditionTool {
  return {
    id: 'condition:lampu',
    kind: 'condition',
    cond: 'lampu',
    mutex: 'meja',
    waiter: { thread: 'P', index: 0 },
    signaler: { thread: 'A', slot },
    spans: [],
  };
}

function run(slot: number, seed: number) {
  const engine = new Engine();
  engine.load(buildEngineConfig(level1_4, [lamp(slot)]), seed);
  while (!engine.isFinished) engine.step();
  return evaluateLevel(level1_4, engine.getSnapshot());
}

describe('Level 1-4: waktu menyalakan lampu (T-091)', () => {
  it(`sinyal sesudah barang ketiga (slot ${LAST_SLOT}): lulus pada banyak seed`, () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(run(LAST_SLOT, seed).ok, `seed ${seed}`).toBe(true);
    }
  });

  it(`sinyal slot ${LAST_SLOT} pada seed tutorial: 3 bintang`, () => {
    expect(run(LAST_SLOT, 10).stars).toBe(3);
  });
});