import { MAX_CLUE_LENGTH, TEAMS, type Team, type View } from '@przeciek/engine';
import type { ReactNode } from 'react';
import { HAS_SERVER } from '../server';
import { text } from '../text';
import { Icon } from '../ui/Icon';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, Heading, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import s from './End.module.css';
import { RateWords } from './RateWords';

const FIELDS = [1, 2, 3, 4];

interface TiebreakProps {
  bar: ReactNode;
  team: Team;
  onSubmit: (topics: readonly string[]) => void;
  children?: ReactNode;
}

export function Tiebreak({ bar, team, onSubmit, children }: TiebreakProps) {
  const names = useTeamNames();
  return (
    <Screen team={team}>
      {bar}
      <Heading title={text.tiebreakTitle(names[team])}>{text.tiebreakLead}</Heading>
      <form
        className={ui.form}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          onSubmit(FIELDS.map((n) => String(data.get(`topic-${n}`) ?? '')));
        }}
      >
        {FIELDS.map((n) => (
          <label key={n} className={ui.field}>
            {text.topic(n)}
            <input name={`topic-${n}`} maxLength={MAX_CLUE_LENGTH} autoComplete="off" />
          </label>
        ))}
        <div className={ui.actions}>
          <Button type="submit">{text.submit}</Button>
        </div>
      </form>
      {children}
    </Screen>
  );
}

interface FinishedProps {
  view: View;
  /** Po grze tematy obu redakcji są jawne. */
  topics: Readonly<Record<Team, readonly string[] | null>>;
  /** Przyciski pod wynikiem. */
  children: ReactNode;
}

export function Finished({ view, topics, children }: FinishedProps) {
  const words = useWording();
  const names = useTeamNames();
  const { winner } = view;
  const decided = winner === 'morning' || winner === 'evening';
  return (
    <main className={s.end} data-team={decided ? winner : undefined}>
      <header className={s.hero}>
        <Icon name={decided ? 'trophy' : 'book'} />
        <h1>{decided ? text.won(names[winner]) : winner ? text.draw : text.over}</h1>
        {decided && <p>{words.wonStory}</p>}
        <p>{text.afterRounds(view.round)}</p>
        {view.rules.scoring !== 'none' && (
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <ScoreCard key={team} team={team} view={view} />
            ))}
          </div>
        )}
      </header>
      <div className={s.rest}>
        <section className={s.secrets} aria-label={text.secretTopics}>
          <h2>{text.secretTopics}</h2>
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <div key={team} className={s.topics} data-team={team}>
                <TeamLabel team={team} />
                <ol>
                  {topics[team]?.map((t, i) => (
                    <li key={t} data-n={i + 1}>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          {HAS_SERVER && <RateWords words={TEAMS.flatMap((team) => topics[team] ?? [])} />}
        </section>
        <div className={ui.actions}>{children}</div>
      </div>
    </main>
  );
}
