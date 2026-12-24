import { type ReactNode, useState } from 'react';
import { text } from '../text';
import { Icon } from './Icon';
import s from './LookSetting.module.css';
import { changeLook, MODES, STYLES, useDark, useLook } from './look';
import { Choice, LinkButton, Sheet, ui } from './ui';

/** Styl i jasny albo ciemny ekran. Zmiana działa od razu i tylko na tym urządzeniu. */
export function LookSetting({ bare }: { bare?: boolean }) {
  const { style, mode } = useLook();
  return (
    <section className={ui.setting} aria-label={text.look.title}>
      {!bare && <h2>{text.look.title}</h2>}
      <p className={ui.muted}>{text.look.note}</p>
      <div className={s.styles}>
        {STYLES.map((option) => (
          <button
            type="button"
            key={option}
            className={s.style}
            aria-pressed={style === option}
            onClick={() => changeLook({ style: option })}
          >
            <span className={s.sample} data-sample={option} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <strong>{text.look.styles[option]}</strong>
            <small>{text.look.styleNotes[option]}</small>
          </button>
        ))}
      </div>
      <Choice
        options={MODES}
        value={mode}
        label={(option) => text.look.mode(text.look.modes[option])}
        show={(option) => text.look.modes[option]}
        onPick={(option) => changeLook({ mode: option })}
      />
    </section>
  );
}

/** Jednym dotknięciem zmienia ekran na ciemny albo jasny. */
export function ModeSwitch() {
  const next = useDark() ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={s.mode}
      aria-label={text.look.switchTo(text.look.modes[next])}
      onClick={() => changeLook({ mode: next })}
    >
      <Icon name={next === 'dark' ? 'moon' : 'sun'} />
      {text.look.modes[next]}
    </button>
  );
}

/** Wygląd pod ręką na ekranach, na których nie ma ustawień. */
export function LookLink({ trigger }: { trigger?: (open: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger ? (
        trigger(() => setOpen(true))
      ) : (
        <LinkButton onClick={() => setOpen(true)}>{text.look.change}</LinkButton>
      )}
      {open && (
        <Sheet title={text.look.title} onClose={() => setOpen(false)}>
          <LookSetting bare />
        </Sheet>
      )}
    </>
  );
}
