import { type Draft, rivalOf, type Team, type View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
import { Button, Heading, Screen, TeamLabel, ui } from '../ui/ui';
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
            <div className={s.digits}>
              {[1, 2, 3, 4].map((n) => (
                <button
                  type="button"
                  key={n}
                  className={s.digit}
                  aria-pressed={chosen === n}
                  aria-label={`${text.guessesBy(by)}, ${text.clue(slot + 1)}: ${n}`}
                  onClick={() =>
                    send({ type: 'select', by, target, slot, value: chosen === n ? null : n })
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

interface GuessesProps {
  target: Team;
  round: number;
  /** Widok każdej redakcji, bo na wspólnym urządzeniu typują obie. */
  views: Readonly<Record<Team, View>>;
  send: (event: Event) => void;
}

export function Guesses({ target, round, views, send }: GuessesProps) {
  const rival = rivalOf(target);
  const order = round === 1 ? [target] : [rival, target];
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
        {target === 'morning' && (
          <Button onClick={() => send({ type: 'openGuesses', team: 'evening' })}>
            {text.guessesOther('evening')}
          </Button>
        )}
        <Button ghost={target === 'morning'} onClick={() => send({ type: 'toTable' })}>
          {text.toTable}
        </Button>
      </div>
    </Screen>
  );
}
