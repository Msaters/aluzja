import { text } from '../text';
import { Icon } from './Icon';
import s from './LookSetting.module.css';
import { CHATS, changeLook, MODES, STYLES, useDark, useLook } from './look';
import { Choice, ui } from './ui';

interface LookSettingProps {
  bare?: boolean;
  /** Wybór czatu ma sens tylko tam, gdzie można grać przez internet. */
  chat?: boolean;
}

/** Styl, kolory i czat. Zmiana działa od razu i tylko na tym urządzeniu. */
export function LookSetting({ bare, chat }: LookSettingProps) {
  const { style, mode, chat: size } = useLook();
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
      {chat && (
        <div className={s.chat}>
          <h3>{text.look.chat}</h3>
          <p className={ui.muted}>{text.look.chatNote}</p>
          <Choice
            options={CHATS}
            value={size}
            label={(option) => text.look.chatSize(text.look.chats[option])}
            show={(option) => text.look.chats[option]}
            onPick={(option) => changeLook({ chat: option })}
          />
        </div>
      )}
    </section>
  );
}

/** Jednym dotknięciem zmienia ekran na ciemny albo jasny. */
export function ModeSwitch() {
  const next = useDark() ? 'light' : 'dark';
  return (
    <button
      type="button"
      data-sound="menu"
      className={s.mode}
      aria-label={text.look.switchTo(text.look.modes[next])}
      onClick={() => changeLook({ mode: next })}
    >
      <Icon name={next === 'dark' ? 'moon' : 'sun'} />
      {text.look.modes[next]}
    </button>
  );
}
