import { PACKS, type Pack } from '@przeciek/engine';
import { text } from '../text';
import { Tick, ui } from '../ui/ui';
import s from './PackSetting.module.css';

interface PackSettingProps {
  packs: readonly Pack[];
  onChange: (packs: readonly Pack[]) => void;
}

/** Paczki można łączyć, ale zawsze zostaje przynajmniej jedna. */
export function PackSetting({ packs, onChange }: PackSettingProps) {
  const toggle = (pack: Pack) => {
    const next = PACKS.filter((p) => (p === pack) !== packs.includes(p));
    if (next.length > 0) onChange(next);
  };
  return (
    <section className={ui.setting} aria-label={text.packs}>
      <h2>{text.packs}</h2>
      <p className={ui.muted}>{text.packsNote}</p>
      <div className={s.packs}>
        {PACKS.map((pack) => (
          <button
            key={pack}
            type="button"
            className={s.pack}
            aria-pressed={packs.includes(pack)}
            onClick={() => toggle(pack)}
          >
            <strong>{text.packNames[pack]}</strong>
            <span>{text.packExamples[pack]}</span>
            <Tick />
          </button>
        ))}
      </div>
    </section>
  );
}
