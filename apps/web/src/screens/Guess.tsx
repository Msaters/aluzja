import { isComplete, type Team, type View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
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
}

/** Typy wpisuje jedna redakcja naraz, a rywale zobaczą je dopiero po odsłonięciu układu. */
export function Guess({ team, ready, view, send }: GuessProps) {
  const words = useWording();
  const names = useTeamNames();
  const target = view.active;
  const draft = view.turns?.[target].draft ?? [];

  if (!ready)
    return (
      <Screen team={team} split>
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
      <Heading title={text.codeOf(names[target])}>
        {team === target ? words.guessOwn : text.guessRival}
      </Heading>
      <Board draft={draft} onPick={(slot, value) => send({ type: 'select', slot, value })}>
        <Button disabled={!isComplete(draft)} onClick={() => send({ type: 'confirmGuess' })}>
          {text.confirmGuess}
        </Button>
      </Board>
    </Screen>
  );
}
