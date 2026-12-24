import { type Draft, isComplete, type Team, type View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
import { useTeamNames } from '../ui/teamNames';
import { Button, Choice, Heading, LinkButton, Screen, ui } from '../ui/ui';
import s from './Guess.module.css';

const NUMBERS = [1, 2, 3, 4];

interface PickerProps {
  draft: Draft;
  /** Treść tropów, gdy są zapisane w aplikacji. */
  clues?: readonly (string | null)[];
  onPick: (slot: number, value: number | null) => void;
}

/** Trzy tropy, a przy każdym cyfry do wyboru. */
export function Picker({ draft, clues, onPick }: PickerProps) {
  return (
    <div className={ui.card}>
      {draft.map((chosen, slot) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
        <div key={slot} className={s.row} data-stacked={clues !== undefined}>
          {clues ? (
            <strong>{clues[slot] ?? text.online.noClue}</strong>
          ) : (
            <span>{text.clue(slot + 1)}</span>
          )}
          <Choice
            options={NUMBERS}
            value={chosen}
            label={(n) => `${text.clue(slot + 1)}: ${n}`}
            onPick={(n) => onPick(slot, chosen === n ? null : n)}
          />
        </div>
      ))}
    </div>
  );
}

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
  const names = useTeamNames();
  const target = view.active;
  const draft = view.turns?.[target].draft ?? [];

  if (!ready)
    return (
      <Screen team={team}>
        <Heading title={text.guessTitle(names[team])}>{text.guessCover(names[target])}</Heading>
        <div className={ui.actions}>
          <Button onClick={() => send({ type: 'startGuess' })}>{text.startGuess}</Button>
          <LinkButton onClick={() => send({ type: 'toTable' })}>{text.toTable}</LinkButton>
        </div>
      </Screen>
    );

  return (
    <Screen team={team}>
      <Heading title={text.codeOf(names[target])}>
        {team === target ? text.guessOwn : text.guessRival}
      </Heading>
      <Picker draft={draft} onPick={(slot, value) => send({ type: 'select', slot, value })} />
      <div className={ui.actions}>
        <Button disabled={!isComplete(draft)} onClick={() => send({ type: 'confirmGuess' })}>
          {text.confirmGuess}
        </Button>
      </div>
    </Screen>
  );
}
