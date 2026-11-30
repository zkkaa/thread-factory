import { useState } from 'react';
import type {
  ControllerState,
  SimulationController,
} from '../../../controller/SimulationController';
import {
  buildConditionTool,
  conditionToolId,
  findConditionSetup,
  readConditionSlot,
} from '../../conditionTool';
import {
  toRealSlot,
  toVisibleSlot,
  visibleSlots,
} from '../../conditionSlots';
import { describeSlot } from '../../doorSlots';
import { replaceTool } from '../../toolSpans';

interface ConditionToolboxProps {
  controller: SimulationController;
  state: ControllerState;
}

const BUTTON =
  'rounded border px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Toolbox Lampu Sinyal (condition variable). Pemain memilih satu slot di
 * program robot pemberi sinyal. Bila program itu berulang (beberapa gelombang),
 * hanya satu siklus yang ditampilkan dan pilihan berlaku di semua gelombang.
 * Terkunci setelah simulasi dimulai.
 */
export function ConditionToolbox({ controller, state }: ConditionToolboxProps) {
  const [message, setMessage] = useState<string | null>(null);
  const { level } = state;
  if (level === null) return null;
  const setup = findConditionSetup(level);
  if (setup === null) return null;

  const editable = state.runState === 'idle';
  const toolId = conditionToolId(setup.condId);
  const realSlot = readConditionSlot(
    state.tools.find((tool) => tool.id === toolId),
  );
  const view = visibleSlots(setup.signalerOps);
  const selected =
    realSlot === null
      ? null
      : toVisibleSlot(realSlot, view.offset, view.period);

  const nameOf = (id: string): string =>
    level.threads.find((thread) => thread.id === id)?.label ?? id;

  const apply = (slot: number | null): void => {
    setMessage(
      replaceTool(controller, toolId, buildConditionTool(setup, slot)),
    );
  };

  return (
    <section
      aria-label="Toolbox Lampu Sinyal"
      className="space-y-2 rounded-lg border border-sun-400 bg-navy-800/90 p-2 text-ink-100"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-sun-400">
          Lampu Sinyal (Condition Variable)
        </span>
        <span className="text-xs text-ink-300">
          {selected === null
            ? 'belum dipasang'
            : `lampu dinyalakan di slot ${selected}`}
        </span>
        <button
          type="button"
          disabled={!editable || selected === null}
          onClick={() => apply(null)}
          className={`${BUTTON} border-ember-500 hover:bg-navy-500`}
        >
          Hapus
        </button>
      </div>

      <p className="text-xs text-ink-300">
        {nameOf(setup.waiter.thread)} akan tidur sampai lampu menyala. Pilih
        slot di program {nameOf(setup.signalerId)} tempat lampu dinyalakan.
        {view.offset > 0 && ' Pilihanmu berlaku di semua gelombang.'}
      </p>

      <div className="flex flex-wrap items-center gap-1">
        {Array.from({ length: view.period + 1 }, (_, slot) => {
          const isSelected = selected === slot;
          return (
            <span key={slot} className="flex items-center gap-1">
              <button
                type="button"
                disabled={!editable}
                aria-label={`Slot ${slot}, ${describeSlot(slot, view.ops)}${
                  isSelected ? ', lampu dinyalakan di sini' : ''
                }`}
                title={`Slot ${slot}: ${describeSlot(slot, view.ops)}`}
                onClick={() => apply(toRealSlot(slot, view.offset))}
                className={`${BUTTON} ${
                  isSelected
                    ? 'border-sun-500 bg-sun-500 text-navy-900'
                    : 'border-navy-500 bg-navy-700 hover:bg-navy-500'
                }`}
              >
                {slot}
              </button>
              {slot < view.period && (
                <span className="rounded border border-navy-500 bg-navy-900 px-2 py-1 text-xs">
                  {view.ops[slot]}
                </span>
              )}
            </span>
          );
        })}
      </div>

      {!editable && (
        <p className="text-xs text-ink-300">
          Alat terkunci karena simulasi sudah dimulai. Tekan Reset untuk
          memindahkan lampu.
        </p>
      )}
      {message !== null && (
        <p role="alert" className="text-xs text-red-300">
          {message}
        </p>
      )}
    </section>
  );
}