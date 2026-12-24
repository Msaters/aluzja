import type { Team, View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
import { GameBar, RoundLabel } from '../ui/GameBar';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, Crest, Heading, LinkButton, Screen, ui } from '../ui/ui';
import { Board } from './Board';

interface GuessProps {
  /** Redakcja, która teraz typuje. */
  team: Team;
  ready: boolean;
  /** Widok typującej redakcji, więc typów rywali tu nie ma. */
  view: View;
  send: (event: Event) => void;
  onQuit: () => void;
}

/** Typy wpisuje jedna redakcja naraz, a rywale zobaczą je dopiero po odsłonięciu układu. */
export function Guess({ team, ready, view, send, onQuit }: GuessProps) {
  const words = useWording();
  const names = useTeamNames();
  const target = view.active;
  const draft = view.turns?.[target].draft ?? [];

  const bar = (
    <GameBar onLeave={onQuit}>
      <RoundLabel round={view.round} />
    </GameBar>
  );

  if (!ready)
    return (
      <Screen team={team} split>
        {bar}
        <Heading title={text.guessTitle(names[team])}>{text.guessCover(names[target])}</Heading>
        <div className={ui.cover}>
          <Crest team={team} />
        </div>
        <div className={ui.actions}>
          <Button onClick={() => send({ type: 'startGuess' })}>{text.startGuess}</Button>
          <LinkButton onClick={() => send({ type: 'toTable' })}>{text.toTable}</LinkButton>
        </div>
      </Screen>
    );

  return (
    <Screen team={team} split>
      {bar}
      <Heading title={text.codeOf(names[target])}>
        {team === target ? words.guessOwn : text.guessRival}
      </Heading>
      <Board
        draft={draft}
        onPick={(slot, value) => send({ type: 'select', slot, value })}
        confirmLabel={text.confirmGuess}
        onConfirm={() => send({ type: 'confirmGuess' })}
      />
    </Screen>
  );
}
