import { type Draft, rivalOf, rivalsGuess, type Team, type View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
import { Button, Choice, Heading, Screen, TeamLabel, ui } from '../ui/ui';
import s from './Guesses.module.css';

interface PickerProps {
  by: Team;
  target: Team;
  draft: Draft;
  send: (event: Event) => void;
}

function Picker({ by, target, draft, send }: PickerProps) {
  return (
    <fieldset className={s.group} data-team={by}>
      <legend>
        <TeamLabel team={by} />
      </legend>
      <div className={ui.card}>
        {draft.map((chosen, slot) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
          <div key={slot} className={s.row}>
            <span>{text.clue(slot + 1)}</span>
            <Choice
              options={[1, 2, 3, 4]}
              value={chosen}
              label={(n) => `${text.guessesBy(by)}, ${text.clue(slot + 1)}: ${n}`}
              onPick={(n) =>
                send({ type: 'select', by, target, slot, value: chosen === n ? null : n })
              }
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

interface GuessesProps {
  target: Team;
  /** Widok każdej redakcji, bo na wspólnym urządzeniu typują obie. */
  views: Readonly<Record<Team, View>>;
  send: (event: Event) => void;
}

export function Guesses({ target, views, send }: GuessesProps) {
  const rival = rivalOf(target);
  const order = rivalsGuess(views[target]) ? [rival, target] : [target];
  return (
    <Screen team={target}>
      <Heading title={text.guessesTitle(target)}>
        {text.guessesLead} {text.openGuessesNote}
      </Heading>
      {order.map((by) => (
        <Picker
          key={by}
          by={by}
          target={target}
          draft={views[by].turns?.[target].draft ?? []}
          send={send}
        />
      ))}
      <div className={ui.actions}>
        <Button onClick={() => send({ type: 'reveal' })}>{text.reveal}</Button>
        <Button ghost onClick={() => send({ type: 'toTable' })}>
          {text.toTable}
        </Button>
      </div>
    </Screen>
  );
}
