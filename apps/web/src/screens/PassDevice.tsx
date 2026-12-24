import { speakerOf, type Team, type View } from '@przeciek/engine';
import { useState } from 'react';
import type { Event } from '../game/session';
import { text } from '../text';
import { GameBar, RoundLabel } from '../ui/GameBar';
import { HoldToReveal } from '../ui/HoldToReveal';
import { SecretList } from '../ui/SecretList';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, Heading, Screen } from '../ui/ui';

interface PassDeviceProps {
  what: 'topics' | 'code';
  team: Team;
  peek: boolean;
  /** Widok redakcji, która podchodzi. Nie zawiera sekretów rywali. */
  view: View;
  send: (event: Event) => void;
  onQuit: () => void;
}

/** Zasłona, przy której podchodzi redakcja po tematy albo informator po układ. */
export function PassDevice({ what, team, peek, view, send, onQuit }: PassDeviceProps) {
  const words = useWording();
  const names = useTeamNames();
  const [seen, setSeen] = useState(false);
  const speaker = speakerOf(view.players, team, view.round);
  const codeLead = view.rules.numbersOnly ? text.codeLeadNumbers : text.codeLead;

  return (
    <Screen team={team} split>
      <GameBar onLeave={onQuit}>
        <RoundLabel round={view.round} />
      </GameBar>
      <Heading
        title={
          what === 'topics'
            ? text.topicsTitle(names[team])
            : speaker
              ? text.comesUp(speaker)
              : words.codeTitle(names[team])
        }
      >
        {what === 'topics'
          ? text.topicsLead
          : speaker
            ? `${text.turnFor(names[team])} ${codeLead}`
            : codeLead}
      </Heading>
      <HoldToReveal count={what === 'topics' ? 4 : 3} onSeen={() => setSeen(true)}>
        <SecretList what={what} team={team} view={view} />
      </HoldToReveal>
      <Button disabled={!seen && !peek} onClick={() => send({ type: 'handOver' })}>
        {peek ? text.toTable : text.handOver}
      </Button>
    </Screen>
  );
}
