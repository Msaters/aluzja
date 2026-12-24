import { useEffect, useState } from 'react';
import { text } from '../text';
import s from './room.module.css';

/** Termin serwera i różnica między jego zegarem a zegarem telefonu. */
export interface Timing {
  readonly deadline: number | null;
  readonly offset: number;
}

const secondsLeft = ({ deadline, offset }: Timing): number | null =>
  deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000));

/** Ile sekund zostało, albo `null` bez limitu czasu. */
export function useSecondsLeft({ deadline, offset }: Timing): number | null {
  const [left, setLeft] = useState(() => secondsLeft({ deadline, offset }));
  useEffect(() => {
    const update = () => setLeft(secondsLeft({ deadline, offset }));
    update();
    if (deadline === null) return;
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [deadline, offset]);
  return left;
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
      {text.minutes(left)}
    </span>
  );
}
