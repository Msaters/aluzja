import { MAX_CLUE_LENGTH, TEAMS, type Team, type View } from '@przeciek/engine';
import type { Event } from '../game/session';
import { text } from '../text';
import { Button, Heading, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import s from './End.module.css';

const FIELDS = [1, 2, 3, 4];

export function Tiebreak({ team, send }: { team: Team; send: (event: Event) => void }) {
  return (
    <Screen team={team}>
      <Heading title={text.tiebreakTitle(team)}>{text.tiebreakLead}</Heading>
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const topics = FIELDS.map((n) => String(data.get(`topic-${n}`) ?? ''));
          send({ type: 'guessTopics', team, topics });
        }}
      >
        {FIELDS.map((n) => (
          <label key={n} className={s.field}>
            {text.topic(n)}
            <input name={`topic-${n}`} maxLength={MAX_CLUE_LENGTH} autoComplete="off" />
          </label>
        ))}
        <div className={ui.actions}>
          <Button type="submit">{text.submit}</Button>
        </div>
      </form>
    </Screen>
  );
}

interface FinishedProps {
  view: View;
  views: Readonly<Record<Team, View>>;
  send: (event: Event) => void;
  onLeave: () => void;
}

export function Finished({ view, views, send, onLeave }: FinishedProps) {
  const { winner } = view;
  const decided = winner === 'morning' || winner === 'evening';
  return (
    <Screen team={decided ? winner : undefined}>
      <Heading title={decided ? text.won(winner) : winner ? text.draw : text.over}>
        {text.afterRounds(view.round)}
      </Heading>
      {view.rules.scoring !== 'none' && (
        <div className={ui.pair}>
          {TEAMS.map((team) => (
            <ScoreCard key={team} team={team} view={view} />
          ))}
        </div>
      )}
      <section className={s.secrets}>
        <p className={ui.muted}>{text.secretTopics}</p>
        <div className={ui.pair}>
          {TEAMS.map((team) => (
            <div key={team} className={`${ui.card} ${s.topics}`}>
              <TeamLabel team={team} />
              <ol>
                {views[team].ownTopics?.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
      <div className={ui.actions}>
        <Button onClick={() => send({ type: 'rematch' })}>{text.rematch}</Button>
        <Button ghost onClick={onLeave}>
          {text.toStart}
        </Button>
      </div>
    </Screen>
  );
}
