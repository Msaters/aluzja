import type { Team, View } from '@przeciek/engine';
import { useState } from 'react';
import type { Event } from '../game/session';
import { text } from '../text';
import { HoldToReveal } from '../ui/HoldToReveal';
import { Button, Heading, Screen, ui } from '../ui/ui';

interface PassDeviceProps {
  what: 'topics' | 'code';
  team: Team;
  peek: boolean;
  /** Widok redakcji, która podchodzi. Nie zawiera sekretów rywali. */
  view: View;
  send: (event: Event) => void;
}

/** Zasłona, przy której podchodzi redakcja po tematy albo informator po układ. */
export function PassDevice({ what, team, peek, view, send }: PassDeviceProps) {
  const [seen, setSeen] = useState(false);
  const topics = view.ownTopics ?? [];
  const numbersOnly = what === 'code' && view.rules.numbersOnly;
  const numbers = what === 'topics' ? [1, 2, 3, 4] : (view.turns?.[team].code ?? []);

  return (
    <Screen team={team}>
      <Heading title={what === 'topics' ? text.topicsTitle(team) : text.codeTitle(team)}>
        {what === 'topics' ? text.topicsLead : numbersOnly ? text.codeLeadNumbers : text.codeLead}
      </Heading>
      <HoldToReveal onSeen={() => setSeen(true)}>
        <ol className={`${ui.card} ${ui.list} ${ui.fill}`} data-numbers-only={numbersOnly}>
          {numbers.map((n) => (
            <li key={n}>
              <span className={ui.number}>{n}</span>
              {!numbersOnly && <span className={ui.word}>{topics[n - 1]}</span>}
            </li>
          ))}
        </ol>
      </HoldToReveal>
      <Button disabled={!seen && !peek} onClick={() => send({ type: 'handOver' })}>
        {peek ? text.toTable : text.handOver}
      </Button>
    </Screen>
  );
}
