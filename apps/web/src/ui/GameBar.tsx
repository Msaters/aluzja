import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import { play, useVolume } from '../sound/player';
import { text } from '../text';
import s from './GameBar.module.css';
import { Icon, type IconName } from './Icon';
import { LookSetting } from './LookSetting';
import { changeLook, useDark } from './look';
import { SoundSetting } from './SoundSetting';
import { Button, Sheet } from './ui';

interface ToolProps extends ComponentProps<'button'> {
  icon: IconName;
  /** Nazwa dla czytników ekranu, a na komputerze także podpowiedź po najechaniu. */
  label: string;
}

/** Mała ikona zamiast przycisku z napisem. */
export function Tool({ icon, label, ...props }: ToolProps) {
  return (
    <button
      type="button"
      data-sound="menu"
      className={s.tool}
      aria-label={label}
      data-tip={label}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}

interface AskProps {
  title: string;
  note: string;
  yes: string;
  no?: string;
  onYes: () => void;
  onNo: () => void;
}

/** Pytanie na wierzchu, bo w małą ikonę łatwo trafić przypadkiem. */
export function Ask({ title, note, yes, no = text.stay, onYes, onNo }: AskProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    play('open');
  }, []);
  return (
    <dialog
      ref={dialog}
      className={s.ask}
      aria-label={title}
      onClose={() => {
        play('close');
        onNo();
      }}
    >
      <h2>{title}</h2>
      <p>{note}</p>
      <div>
        <Button onClick={() => dialog.current?.close()}>{no}</Button>
        <Button ghost onClick={onYes}>
          {yes}
        </Button>
      </div>
    </dialog>
  );
}

export interface GameToolsProps {
  /** W pokoju wychodzi się z miejsca przy stole, a na jednym urządzeniu z partii. */
  room?: boolean;
  /** Czy partia toczy się przez internet, z czatem w aplikacji. */
  online?: boolean;
  onSettings?: (() => void) | undefined;
  onEnd?: (() => void) | undefined;
  onLeave: () => void;
}

/** Rzadziej używane przyciski jako małe ikony, takie same na każdym ekranie gry. */
export function GameTools({ room, online, onSettings, onEnd, onLeave }: GameToolsProps) {
  const [open, setOpen] = useState<'look' | 'sound' | 'end' | 'leave' | null>(null);
  const next = useDark() ? 'light' : 'dark';
  const close = () => setOpen(null);
  const { leaveGame, endAsk } = text;
  const leave = room ? leaveGame.room : leaveGame.device;
  return (
    <div className={s.tools}>
      {/* Na jednym urządzeniu styl wybiera się przed grą, a w pokoju każdy ma swój. */}
      {room && <Tool icon="palette" label={text.look.change} onClick={() => setOpen('look')} />}
      <Tool
        icon={next === 'dark' ? 'moon' : 'sun'}
        label={text.look.switchTo(text.look.modes[next])}
        onClick={() => changeLook({ mode: next })}
      />
      <Tool
        icon={useVolume() === 'off' ? 'muted' : 'sound'}
        label={text.sound.title}
        onClick={() => setOpen('sound')}
      />
      {onSettings && <Tool icon="gear" label={text.settingsTitle} onClick={onSettings} />}
      {onEnd && <Tool icon="flag" label={text.endGame} onClick={() => setOpen('end')} />}
      <Tool icon="exit" label={leave.label} onClick={() => setOpen('leave')} />
      {open === 'look' && (
        <Sheet title={text.look.title} onClose={close}>
          <LookSetting bare chat={online === true} />
        </Sheet>
      )}
      {open === 'sound' && (
        <Sheet title={text.sound.title} onClose={close}>
          <SoundSetting bare />
        </Sheet>
      )}
      {open === 'end' && onEnd && <Ask {...endAsk} onYes={onEnd} onNo={close} />}
      {open === 'leave' && (
        <Ask title={leave.title} note={leave.note} yes={text.quit} onYes={onLeave} onNo={close} />
      )}
    </div>
  );
}

/** Pasek nad grą: po lewej runda i zegar, po prawej ikony. */
export function GameBar({ children, ...tools }: GameToolsProps & { children?: ReactNode }) {
  return (
    <div className={s.bar} data-game-bar="">
      <div className={s.info}>{children}</div>
      <GameTools {...tools} />
    </div>
  );
}

export function RoundLabel({ round }: { round: number }) {
  return <span className={s.round}>{text.round(round)}</span>;
}
