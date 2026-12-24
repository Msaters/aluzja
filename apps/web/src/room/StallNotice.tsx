import type { View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useEffect, useReducer, useState } from 'react';
import { play } from '../sound/player';
import { text } from '../text';
import { Button } from '../ui/ui';
import type { Timing } from './Clock';
import s from './StallNotice.module.css';

/** Po „Poczekaj” powiadomienie wraca, jeśli gra dalej stoi. */
const SNOOZE_MS = 2 * 60_000;

interface StallNoticeProps {
  view: View;
  timing: Timing;
  send: (message: ClientMessage) => void;
}

/** Mówi gospodarzowi, że gra na kogoś czeka, i pozwala wrócić z wszystkimi do pokoju. */
export function StallNotice({ view: { stall }, timing: { offset }, send }: StallNoticeProps) {
  const [snoozed, setSnoozed] = useState({ stall: 0, until: 0 });
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const waiting = stall !== null;
  // Sprawdzamy co sekundę zegar, bo jedno długie odliczanie gubi się po uśpieniu komputera.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  const shown =
    stall !== null &&
    Date.now() + offset >= (snoozed.stall === stall.at ? snoozed.until : stall.at);
  // Gospodarz może akurat patrzeć w inne okno.
  useEffect(() => {
    if (shown) play('alert');
  }, [shown]);
  if (!shown) return null;
  return (
    <section className={s.notice} role="alert" aria-label={text.room.stall.title}>
      <h2>{text.room.stall.title}</h2>
      <p>
        {(stall.away ? text.room.stall.away : text.room.stall.idle)(stall.names.join(', '))}{' '}
        {text.room.stall.note}
      </p>
      <div>
        <Button onClick={() => send({ type: 'pauseGame' })}>{text.room.toLobby}</Button>
        <Button
          ghost
          onClick={() => setSnoozed({ stall: stall.at, until: Date.now() + offset + SNOOZE_MS })}
        >
          {text.room.stall.wait}
        </Button>
      </div>
    </section>
  );
}
