import { rivalsGuess, TEAMS, type View } from '@przeciek/engine';
import { type ReactNode, useState } from 'react';
import { text } from '../text';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, Heading, LinkButton, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import { type MarkAction, Marks, nextLabel } from './Marks';
import { guessed, Outcomes } from './Outcomes';
import s from './Result.module.css';

interface ResultProps {
  /** Pasek z ikonami, inny w pokoju i na jednym urządzeniu. */
  bar: ReactNode;
  view: View;
  send: (action: MarkAction | { type: 'next' }) => void;
}

/** Wynik policzony z typów. Zmiana punktów jest schowana, żeby nikt nie zrobił jej przypadkiem. */
export function Result({ bar, view, send }: ResultProps) {
  const names = useTeamNames();
  const words = useWording();
  const [correcting, setCorrecting] = useState(false);
  const result = view.results.at(-1);
  return (
    <Screen wide>
      {bar}
      <div className={`${ui.columns} ${ui.roomy}`}>
        <div className={ui.column}>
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
              {result.own && <p>{words.story(result.own, result.rival)}</p>}
              {correcting ? (
                <Marks
                  target={result.team}
                  outcomes={result}
                  withRival={rivalsGuess(view)}
                  guesses={{ own: guessed(result.ownGuess), rival: guessed(result.rivalGuess) }}
                  send={send}
                />
              ) : (
                <Outcomes view={view} result={result} />
              )}
              <LinkButton onClick={() => setCorrecting(!correcting)}>
                {correcting ? text.corrected : text.correct}
              </LinkButton>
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
