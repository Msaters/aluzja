import { useEffect, useReducer } from 'react';
import { text } from '../text';
import { Icon } from '../ui/Icon';
import s from './room.module.css';

/** Termin serwera i różnica między jego zegarem a zegarem telefonu. */
export interface Timing {
  readonly deadline: number | null;
  readonly offset: number;
}

const secondsLeft = ({ deadline, offset }: Timing): number | null =>
  deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000));

/** Ile sekund zostało, albo `null` bez limitu czasu. */
export function useSecondsLeft(timing: Timing): number | null {
  // Liczymy przy każdym rysowaniu, bo zapamiętany czas mignąłby na ekranie kolejnej fazy.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const runs = timing.deadline !== null;
  useEffect(() => {
    if (!runs) return;
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [runs]);
  return secondsLeft(timing);
}

export function Clock({ timing }: { timing: Timing }) {
  const left = useSecondsLeft(timing);
  if (left === null) return null;
  return (
    <span
      className={s.clock}
      role="timer"
      aria-label={text.online.timeLeft}
      data-urgent={left <= 10}
    >
      <Icon name="timer" />
      {text.minutes(left)}
    </span>
  );
}
