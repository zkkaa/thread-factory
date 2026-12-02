import { APP_VERSION } from '../../../version';
import {
  ASSET_CREDITS,
  GENERATOR_NOTE,
  ICON_NOTE,
  TEAM_PROFILES,
} from '../../credits';
import type { AssetCredit, CreditKind } from '../../credits';

/** Warna pastel kartu kredit & tim; dipakai bergilir menurut urutan. */
const CARD_TINTS = ['bg-[#fff1b8]', 'bg-[#e3d6f5]', 'bg-[#d3e6b0]'] as const;

/** Judul tiap kelompok tools sesuai `kind`. */
const KIND_LABELS: Record<CreditKind, string> = {
  teknologi: 'Teknologi',
  aset: 'Aset & Suara',
};

/** Urutan tampil kelompok. */
const KIND_ORDER: readonly CreditKind[] = ['teknologi', 'aset'];

function CreditGroup({
  kind,
  credits,
}: {
  kind: CreditKind;
  credits: readonly AssetCredit[];
}) {
  if (credits.length === 0) return null;
  return (
    <div>
      <h3 className="text-lg font-black">{KIND_LABELS[kind]}</h3>
      <ul className="mt-1 grid grid-cols-2 gap-3">
        {credits.map((credit, index) => (
          <li
            key={credit.name}
            className={`flex flex-col gap-1 rounded-lg border-[3px] border-navy-900 px-3 py-2 shadow-[3px_3px_0_#0b1f3a] ${
              CARD_TINTS[index % CARD_TINTS.length]
            }`}
          >
            <span className="text-sm font-black leading-tight">
              {credit.name}
            </span>
            <span className="text-xs leading-tight text-navy-700">
              {credit.source}
            </span>
            <span className="mt-auto self-start rounded-full border-2 border-navy-900 bg-sun-400 px-2 text-xs font-black">
              {credit.license}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Isi tab Tim Pengembang: daftar kartu anggota beserta foto masing-masing. */
export function TeamPanel() {
  return (
    <section
      className="flex flex-col gap-3 pt-1"
      aria-label="Tim Pengembang"
    >
      <div>
        <h2 className="text-2xl font-black leading-tight">Tim Pengembang</h2>
        <p className="text-sm font-bold text-navy-800">
          Kelompok Sistem Operasi - Thread Factory
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-3">
        {TEAM_PROFILES.map((member, index) => (
          <li
            key={member.name}
            className={`flex items-center gap-3 rounded-lg border-[3px] border-navy-900 px-3 py-2.5 shadow-[3px_3px_0_#0b1f3a] ${
              CARD_TINTS[index % CARD_TINTS.length]
            }`}
          >
            <img
              src={member.photo}
              alt={`Foto ${member.name}`}
              className="h-16 w-16 shrink-0 rounded-lg border-[2.5px] border-navy-900 bg-cream-50 object-contain p-0.5"
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-base font-black leading-tight">
                {member.name}
              </span>
              <span className="mt-0.5 self-start rounded-full border-2 border-navy-900 bg-sun-400 px-2 py-0 text-[11px] font-black">
                {member.nim}
              </span>
              <span className="truncate text-xs font-semibold text-navy-700">
                {member.github}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Isi tab Tools: kartu teknologi dan aset, catatan, serta versi aplikasi. */
export function CreditsPanel() {
  return (
    <section className="flex flex-col gap-4 pt-1" aria-label="Tools">
      <h2 className="text-2xl font-black">Tools</h2>

      {KIND_ORDER.map((kind) => (
        <CreditGroup
          key={kind}
          kind={kind}
          credits={ASSET_CREDITS.filter((credit) => credit.kind === kind)}
        />
      ))}

      <div className="flex flex-col gap-1 rounded-lg border-[3px] border-dashed border-navy-900/60 bg-[#fff6d6] px-3 py-2 text-sm">
        <p>{ICON_NOTE}</p>
        <p>{GENERATOR_NOTE}</p>
      </div>

      <p className="text-sm text-navy-700">
        Thread Factory: Pabrik Rebutan v{APP_VERSION}
      </p>
    </section>
  );
}
