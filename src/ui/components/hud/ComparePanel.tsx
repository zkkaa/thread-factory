import type {
  ControllerState,
  SimulationController,
} from '../../../controller/SimulationController';
import type { SandboxValues } from '../../../levels/sandbox';
import { isSandboxSupported } from '../../../levels/sandbox';
import { PhaserGame } from '../../../PhaserGame';
import { sideBadge, sideTitle } from '../../comparePanel';
import { SandboxDrawer } from './SandboxDrawer';
import { ToolboxHud } from './ToolboxHud';

interface ComparePanelProps {
  label: 'A' | 'B';
  /** Id wadah Phaser; harus berbeda antar panel. */
  arenaId: string;
  controller: SimulationController;
  state: ControllerState;
  levelId: string;
  values: SandboxValues;
  error: string | null;
  onChange: (values: SandboxValues) => void;
  onReset: () => void;
  reduceMotion: boolean;
}

/** Satu sisi perbandingan: arena mini, parameter (bila ada), toolbox, dan hasil ringkas. */
export function ComparePanel({
  label,
  arenaId,
  controller,
  state,
  levelId,
  values,
  error,
  onChange,
  onReset,
  reduceMotion,
}: ComparePanelProps) {
  const finished = state.runState === 'finished';
  const badge = finished ? sideBadge(state.result?.ok ?? null) : null;
  return (
    <section
      aria-label={`Panel ${label}`}
      className="space-y-2 rounded-xl border border-navy-500 bg-navy-800 p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-sun-400">
          {sideTitle(label, state.tools)}
        </h2>
        <div className="flex items-center gap-2 text-sm text-ink-300">
          <span>Tick {state.snapshot?.tick ?? 0}</span>
          {badge === null ? (
            <span>{finished ? 'Selesai' : 'Belum selesai'}</span>
          ) : (
            <span
              className={
                badge.text === 'BENAR'
                  ? 'rounded border border-emerald-400 bg-emerald-900/60 px-2 py-0.5 font-bold text-emerald-200'
                  : 'rounded border border-red-400 bg-red-900/60 px-2 py-0.5 font-bold text-red-200'
              }
            >
              <span aria-hidden="true">{badge.icon}</span> {badge.text}
            </span>
          )}
        </div>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-navy-900">
        <PhaserGame
          controller={controller}
          reduceMotion={reduceMotion}
          parentId={arenaId}
        />
      </div>

      {isSandboxSupported(levelId) && (
        <SandboxDrawer
          levelId={levelId}
          values={values}
          error={error}
          onChange={onChange}
          onReset={onReset}
        />
      )}
      {!isSandboxSupported(levelId) && error !== null && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}

      <ToolboxHud controller={controller} state={state} />
    </section>
  );
}
