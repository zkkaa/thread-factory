import { useState } from 'react';
import type {
  ControllerState,
  SimulationController,
} from '../../../controller/SimulationController';
import { toolBus } from '../../../game/toolBus';
import { findBeltSetup } from '../../beltTool';
import { findConditionSetup } from '../../conditionTool';
import {
  buildSharedMutexTool,
  buildSharedSemaphoreTool,
  clickSlot,
  describeSlot,
  readSharedDoor,
  semaphoreToolId,
  slotCount,
  type ClickState,
  type Door,
} from '../../doorSlots';
import { useDoorPlacement } from '../../hooks/useDoorPlacement';
import { useGatePlacement } from '../../hooks/useGatePlacement';
import { mutexToolId, replaceTool } from '../../toolSpans';
import { BeltToolbox } from './BeltToolbox';
import { ConditionToolbox } from './ConditionToolbox';
import { findRwSetup } from '../../rwTool';
import { RwToolbox } from './RwToolbox';
import { GateDragChip } from './GateDragChip';
import { ToolboxDock, type DockTab } from './ToolboxDock';

interface ToolboxHudProps {
  controller: SimulationController;
  state: ControllerState;
}

const IDLE: ClickState = { phase: 'idle' };

const BUTTON =
  'rounded border px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Toolbox bawah (PRD 17.2). Menampilkan hanya alat yang tersedia di level,
 * satu per tab (ToolboxDock). Pintu dipasang dengan menyeret chip ke slot di
 * arena (pintu masuk dahulu, lalu pintu keluar), atau lewat mode klik slot
 * sebagai alternatif. Terkunci setelah simulasi dimulai.
 *
 * Alat mutex dan semaphore hanya dipasang pada thread yang programnya sama
 * panjang dengan robot pertama. Di Level 1-5 Pengepak berprogram lain dan
 * tidak ikut dijaga; tanpa penyaringan ini applyTools menolak rentang yang
 * di luar program Pengepak.
 */
export function ToolboxHud({ controller, state }: ToolboxHudProps) {
  const { level } = state;
  const mutex = level?.resources.find((resource) => resource.kind === 'mutex');
  const sem = level?.resources.find(
    (resource) => resource.kind === 'semaphore',
  );
  const first = level?.threads[0];
  if (level === null || first === undefined) {
    return null;
  }

  const hasMutex =
    mutex !== undefined && level.availableTools.includes('mutex');
  const hasSemaphore =
    sem !== undefined && level.availableTools.includes('semaphore');
  const hasCondition =
    level.availableTools.includes('condition') &&
    findConditionSetup(level) !== null;
   const hasBelt = findBeltSetup(level) !== null;
    const hasRw = findRwSetup(level) !== null;

    if (!hasMutex && !hasSemaphore && !hasCondition && !hasBelt && !hasRw) {
      return null;
    }

  const guardedIds = level.threads
    .filter((thread) => thread.program.length === first.program.length)
    .map((thread) => thread.id);
  const ops = first.program.map((instruction) => instruction.op);

  const tabs: DockTab[] = [];
  if (hasBelt) {
    tabs.push({
      id: 'belt',
      label: 'Ban Berjalan',
      content: <BeltToolbox controller={controller} state={state} />,
    });
  }
  if (hasMutex) {
    tabs.push({
      id: 'mutex',
      label: 'Pintu Mutex',
      content: (
        <MutexToolbox
          controller={controller}
          state={state}
          mutexId={mutex.id}
          threadIds={guardedIds}
          ops={ops}
        />
      ),
    });
  }
  if (hasSemaphore) {
    const scope = level.semaphoreScope;
    const semThreadIds = scope?.threadIds ?? guardedIds;
    const semTarget =
      scope !== undefined
        ? (level.threads.find((t) => scope.threadIds.includes(t.id)) ?? first)
        : first;
    const semOps = semTarget.program.map((instruction) => instruction.op);
    tabs.push({
      id: 'semaphore',
      label: 'Kartu Akses',
      content: (
        <SemaphoreToolbox
          controller={controller}
          state={state}
          semId={scope?.sem ?? sem.id}
          initialValue={sem.initialValue}
          threadIds={semThreadIds}
          ops={semOps}
        />
      ),
    });
  }
  if (hasCondition) {
    tabs.push({
      id: 'condition',
      label: 'Lampu Sinyal',
      content: <ConditionToolbox controller={controller} state={state} />,
    });
  }
    if (hasRw) {
    tabs.push({
      id: 'rwlock',
      label: 'Kunci Papan',
      content: <RwToolbox controller={controller} state={state} />,
    });
  }
  return <ToolboxDock tabs={tabs} />;
}

interface MutexToolboxProps extends ToolboxHudProps {
  mutexId: string;
  threadIds: readonly string[];
  ops: readonly string[];
}

function MutexToolbox({
  controller,
  state,
  mutexId,
  threadIds,
  ops,
}: MutexToolboxProps) {
  const [open, setOpen] = useState(false);
  const [click, setClick] = useState<ClickState>(IDLE);
  const [message, setMessage] = useState<string | null>(null);

  const total = slotCount(ops.length);
  const editable = state.runState === 'idle';
  const activeClick = editable ? click : IDLE;

  const toolId = mutexToolId(mutexId);
  const door = readSharedDoor(state.tools.find((tool) => tool.id === toolId));

  const apply = (next: Door | null): void => {
    const tool = buildSharedMutexTool(mutexId, threadIds, next);
    setMessage(replaceTool(controller, toolId, tool));
  };

  // Pintu lengkap dari seret-lepas di arena (lihat game/doorDrag.ts).
  const phase = useDoorPlacement((placed) => {
    setClick(IDLE);
    apply(placed);
  });

  const handleSlot = (slot: number): void => {
    if (!editable) return;
    const result = clickSlot(activeClick, slot, total);
    setClick(result.state);
    if (result.door !== null) apply(result.door);
    else setMessage(null);
  };

  const status =
    door === null
      ? 'belum dipasang'
      : `masuk slot ${door.entry}, keluar slot ${door.exit}`;

  // Label chip tidak berubah saat dragstart (Chrome membatalkan seret bila
  // DOM berubah di dragstart); baru berubah setelah pintu masuk dilepas.
  const dragLabel =
    phase.phase === 'holdingExit'
      ? `Seret pintu keluar (masuk di slot ${phase.entry})`
      : 'Seret pintu masuk';

  return (
    <section
      aria-label="Toolbox"
      className="space-y-2 rounded-lg border border-navy-500 bg-navy-800/90 p-2 text-ink-100"
    >
      {open && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1">
            {Array.from({ length: total }, (_, slot) => {
              const isEntry =
                activeClick.phase === 'entry' && activeClick.entry === slot;
              const isDoor =
                door !== null && (slot === door.entry || slot === door.exit);
              const blocked =
                !editable ||
                (activeClick.phase === 'idle' && slot === total - 1);
              return (
                <span key={slot} className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={blocked}
                    aria-label={`Slot ${slot}, ${describeSlot(slot, ops)}${
                      isDoor ? ', ada pintu' : ''
                    }${isEntry ? ', pintu masuk dipilih' : ''}`}
                    title={`Slot ${slot}: ${describeSlot(slot, ops)}`}
                    onClick={() => handleSlot(slot)}
                    className={`${BUTTON} ${
                      isEntry
                        ? 'border-sun-400 ring-2 ring-sun-400'
                        : isDoor
                          ? 'border-sun-500 bg-sun-500 text-navy-900'
                          : 'border-navy-500 bg-navy-700 hover:bg-navy-500'
                    }`}
                  >
                    {slot}
                  </button>
                  {slot < ops.length && (
                    <span
                      className={`rounded border px-2 py-1 text-xs ${
                        door !== null && slot >= door.entry && slot < door.exit
                          ? 'border-sun-500 bg-navy-500'
                          : 'border-navy-500 bg-navy-900'
                      }`}
                    >
                      {ops[slot]}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
          <p className="text-xs text-ink-300">
            {activeClick.phase === 'idle'
              ? 'Klik slot untuk memasang pintu masuk.'
              : `Pintu masuk di slot ${activeClick.entry}. Klik slot sesudahnya untuk pintu keluar.`}{' '}
            {activeClick.phase === 'entry' && (
              <button
                type="button"
                onClick={() => setClick(IDLE)}
                className="underline"
              >
                Batal
              </button>
            )}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-300">
          Toolbox
        </span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={`${BUTTON} border-sun-400 bg-navy-700 hover:bg-navy-500`}
        >
          Pintu Mutex ({status})
        </button>
        <span
          draggable={editable}
          title="Seret ke slot di jalan robot (atau pakai klik slot)"
          onDragStart={(event) => {
            event.dataTransfer.setData('text/plain', 'pintu-mutex');
            event.dataTransfer.effectAllowed = 'copy';
            toolBus.emit('dragStart', { kind: 'mutex' });
          }}
          onDragEnd={() => toolBus.emit('dragEnd', null)}
          className={`${BUTTON} select-none border-sun-400 bg-navy-700 ${
            editable ? 'cursor-grab' : 'cursor-not-allowed opacity-50'
          }`}
        >
          {dragLabel}
        </span>
        {phase.phase === 'holdingExit' && (
          <button
            type="button"
            onClick={() => toolBus.emit('cancel', null)}
            className={`${BUTTON} border-navy-500 hover:bg-navy-500`}
          >
            Batal
          </button>
        )}
        <button
          type="button"
          disabled={!editable || door === null}
          onClick={() => {
            setClick(IDLE);
            apply(null);
          }}
          className={`${BUTTON} border-ember-500 hover:bg-navy-500`}
        >
          Hapus
        </button>
      </div>

      {!editable && (
        <p className="text-xs text-ink-300">
          Alat terkunci karena simulasi sudah dimulai. Tekan Reset untuk
          mengubah pintu.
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

interface SemaphoreToolboxProps extends ToolboxHudProps {
  semId: string;
  initialValue: number;
  threadIds: readonly string[];
  ops: readonly string[];
}

export function SemaphoreToolbox({
  controller,
  state,
  semId,
  initialValue,
  threadIds,
  ops,
}: SemaphoreToolboxProps) {
  const [open, setOpen] = useState(false);
  const [click, setClick] = useState<ClickState>(IDLE);
  const [message, setMessage] = useState<string | null>(null);

  const total = slotCount(ops.length);
  const editable = state.runState === 'idle';
  const activeClick = editable ? click : IDLE;

  const toolId = semaphoreToolId(semId);
  const existingTool = state.tools.find((tool) => tool.id === toolId);
  const door = readSharedDoor(existingTool);

  const initialTokens =
    existingTool && existingTool.kind === 'semaphore'
      ? existingTool.value
      : (initialValue ?? 3);
  const [tokenCount, setTokenCount] = useState<number>(initialTokens);

  const apply = (next: Door | null, val = tokenCount): void => {
    const tool = buildSharedSemaphoreTool(semId, val, threadIds, next);
    setMessage(replaceTool(controller, toolId, tool));
  };

  // Kartu Akses dilepas di pintu aula pada arena (lihat game/gateDrag.ts).
  useGatePlacement((placed) => {
    setClick(IDLE);
    apply(placed);
  });

  const handleValueChange = (newVal: number) => {
    if (!editable) return;
    const clamped = Math.max(1, Math.min(8, newVal));
    setTokenCount(clamped);
    if (door !== null) {
      apply(door, clamped);
    }
  };

  const handleSlot = (slot: number): void => {
    if (!editable) return;
    const result = clickSlot(activeClick, slot, total);
    setClick(result.state);
    if (result.door !== null) apply(result.door);
    else setMessage(null);
  };

  const status =
    door === null
      ? 'belum dipasang'
      : `masuk slot ${door.entry}, keluar slot ${door.exit}`;

  return (
    <section
      aria-label="Semaphore Toolbox"
      className="space-y-2 rounded-lg border border-teal-500 bg-navy-800/90 p-2 text-ink-100"
    >
      {open && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1">
            {Array.from({ length: total }, (_, slot) => {
              const isEntry =
                activeClick.phase === 'entry' && activeClick.entry === slot;
              const isDoor =
                door !== null && (slot === door.entry || slot === door.exit);
              const blocked =
                !editable ||
                (activeClick.phase === 'idle' && slot === total - 1);
              return (
                <span key={slot} className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={blocked}
                    aria-label={`Slot ${slot}, ${describeSlot(slot, ops)}${
                      isDoor ? ', ada gerbang kartu' : ''
                    }${isEntry ? ', gerbang masuk dipilih' : ''}`}
                    title={`Slot ${slot}: ${describeSlot(slot, ops)}`}
                    onClick={() => handleSlot(slot)}
                    className={`${BUTTON} ${
                      isEntry
                        ? 'border-teal-400 ring-2 ring-teal-400'
                        : isDoor
                          ? 'border-teal-500 bg-teal-500 text-navy-900'
                          : 'border-navy-500 bg-navy-700 hover:bg-navy-500'
                    }`}
                  >
                    {slot}
                  </button>
                  {slot < ops.length && (
                    <span
                      className={`rounded border px-2 py-1 text-xs ${
                        door !== null && slot >= door.entry && slot < door.exit
                          ? 'border-teal-500 bg-navy-500'
                          : 'border-navy-500 bg-navy-900'
                      }`}
                    >
                      {ops[slot]}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
          <p className="text-xs text-ink-300">
            {activeClick.phase === 'idle'
              ? 'Klik slot untuk memasang gerbang masuk semaphore.'
              : `Gerbang masuk di slot ${activeClick.entry}. Klik slot sesudahnya untuk gerbang keluar.`}{' '}
            {activeClick.phase === 'entry' && (
              <button
                type="button"
                onClick={() => setClick(IDLE)}
                className="underline"
              >
                Batal
              </button>
            )}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-teal-400">
          Kartu Akses (Semaphore)
        </span>

        {/* Stepper nilai semaphore (1..8) */}
        <div className="flex items-center gap-1 rounded border border-teal-500/50 bg-navy-900 px-2 py-0.5">
          <span className="text-xs text-ink-300">Kapasitas:</span>
          <button
            type="button"
            aria-label="Kurangi nilai semaphore"
            disabled={!editable || tokenCount <= 1}
            onClick={() => handleValueChange(tokenCount - 1)}
            className="rounded px-1.5 py-0.5 text-xs font-bold hover:bg-teal-600/30 disabled:opacity-40"
          >
            -
          </button>
          <span
            data-testid="semaphore-value"
            className="w-4 text-center text-xs font-bold text-teal-300"
          >
            {tokenCount}
          </span>
          <button
            type="button"
            aria-label="Tambah nilai semaphore"
            disabled={!editable || tokenCount >= 8}
            onClick={() => handleValueChange(tokenCount + 1)}
            className="rounded px-1.5 py-0.5 text-xs font-bold hover:bg-teal-600/30 disabled:opacity-40"
          >
            +
          </button>
        </div>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={`${BUTTON} border-teal-400 bg-navy-700 hover:bg-navy-500`}
        >
          Gerbang Kartu ({status})
        </button>
        <GateDragChip editable={editable} />

        <button
          type="button"
          disabled={!editable || door === null}
          onClick={() => {
            setClick(IDLE);
            apply(null);
          }}
          className={`${BUTTON} border-ember-500 hover:bg-navy-500`}
        >
          Hapus
        </button>
      </div>

      {!editable && (
        <p className="text-xs text-ink-300">
          Alat terkunci karena simulasi sudah dimulai. Tekan Reset untuk
          mengubah nilai atau posisi gerbang.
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
