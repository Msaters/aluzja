import { type Draft, isComplete, rivalsGuess, TEAMS, type View } from '@przeciek/engine';
import { codeText, text } from '../text';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, Heading, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import { type MarkAction, Marks, nextLabel } from './Marks';
import s from './Result.module.css';

const guessed = (draft: Draft) => (isComplete(draft) ? codeText(draft) : null);

interface ResultProps {
  view: View;
  send: (action: MarkAction | { type: 'next' }) => void;
}

/** Wynik policzony z typów. Pomyłkę we wpisywaniu można tu poprawić. */
export function Result({ view, send }: ResultProps) {
  const names = useTeamNames();
  const words = useWording();
  const result = view.results.at(-1);
  return (
    <Screen wide>
      <div className={ui.columns}>
        <div className={ui.column}>
          <span className={ui.muted}>{text.round(view.round)}</span>
          <Heading title={text.resultTitle}>{text.resultLead}</Heading>
          {result && (
            <section
              className={`${ui.card} ${s.team}`}
              data-team={result.team}
              aria-label={text.codeOf(names[result.team])}
            >
              <div className={s.top}>
                <TeamLabel team={result.team} />
                <span className={s.code}>{result.code.join('-')}</span>
              </div>
              {result.own && <p>{words.story(result.own === 'hit', result.rival === 'hit')}</p>}
              <Marks
                target={result.team}
                outcomes={result}
                withRival={rivalsGuess(view)}
                guesses={{ own: guessed(result.ownGuess), rival: guessed(result.rivalGuess) }}
                send={send}
              />
            </section>
          )}
        </div>
        <div className={ui.column}>
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <ScoreCard key={team} team={team} view={view} />
            ))}
          </div>
          <div className={ui.actions}>
            <Button onClick={() => send({ type: 'next' })}>{nextLabel(view)}</Button>
          </div>
        </div>
      </div>
    </Screen>
  );
}
