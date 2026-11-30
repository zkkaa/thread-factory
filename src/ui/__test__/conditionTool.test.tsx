import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SimulationController } from '../../controller/SimulationController';
import { level1_3 } from '../../levels/module1/level-1-3';
import {
  LEVEL_1_4_ASSEMBLER_PROGRAM,
  level1_4,
} from '../../levels/module1/level-1-4';
import { ConditionToolbox } from '../components/hud/ConditionToolbox';
import {
  buildConditionTool,
  conditionToolId,
  findConditionSetup,
  readConditionSlot,
} from '../conditionTool';
import { replaceTool } from '../toolSpans';

/** Slot nyata sesudah barang ketiga: paling akhir program perakit (12). */
const LAST_SLOT = LEVEL_1_4_ASSEMBLER_PROGRAM.length;

describe('conditionTool (T-091)', () => {
  it('membaca penunggu dan pemberi sinyal dari data level 1-4', () => {
    const setup = findConditionSetup(level1_4);
    expect(setup).toEqual({
      condId: 'lampu',
      mutexId: 'meja',
      waiter: { thread: 'P', index: 0 },
      signalerId: 'A',
      signalerOps: LEVEL_1_4_ASSEMBLER_PROGRAM.map((ins) => ins.op),
    });
  });

  it('level tanpa condition atau SPIN_UNTIL menghasilkan null', () => {
    expect(findConditionSetup(level1_3)).toBeNull();
  });

  it('buildConditionTool: slot null melepas, slot angka membangun alat', () => {
    const setup = findConditionSetup(level1_4);
    if (setup === null) throw new Error('setup null');
    expect(buildConditionTool(setup, null)).toBeNull();
    const tool = buildConditionTool(setup, LAST_SLOT);
    expect(tool?.id).toBe(conditionToolId('lampu'));
    expect(readConditionSlot(tool)).toBe(LAST_SLOT);
    expect(readConditionSlot(null)).toBeNull();
  });
});

describe('ConditionToolbox (T-091)', () => {
  function loaded() {
    const controller = new SimulationController();
    controller.loadLevel(level1_4);
    return controller;
  }

  function render(controller: SimulationController): string {
    return renderToStaticMarkup(
      <ConditionToolbox
        controller={controller}
        state={controller.getState()}
      />,
    );
  }

  it('idle: hanya satu siklus (slot 0 sampai 4) dan tidak disabled', () => {
    const html = render(loaded());
    expect(html).toMatch(/aria-label="Slot 4, sesudah WRITE/);
    expect(html).not.toMatch(/aria-label="Slot 5,/);
    expect(html).not.toMatch(/aria-label="Slot 12,/);
    expect(html).toMatch(/belum dipasang/);
    expect(html).toMatch(/berlaku di semua gelombang/);
    expect(html).not.toMatch(/Alat terkunci/);
  });

  it('setelah alat dipasang di slot terakhir: tampil sebagai slot 4', () => {
    const controller = loaded();
    const setup = findConditionSetup(level1_4);
    if (setup === null) throw new Error('setup null');
    const error = replaceTool(
      controller,
      conditionToolId('lampu'),
      buildConditionTool(setup, LAST_SLOT),
    );
    expect(error).toBeNull();
    const html = render(controller);
    expect(html).toMatch(/lampu dinyalakan di slot 4/);
    expect(html).toMatch(/lampu dinyalakan di sini/);
  });

  it('setelah simulasi dimulai: terkunci dan tombol disabled', () => {
    const controller = loaded();
    controller.step();
    const html = render(controller);
    expect(html).toMatch(/Alat terkunci/);
    expect(html).toMatch(/disabled/);
  });
});