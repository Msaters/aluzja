import { POINTS_TO_END, type Score, type Team } from '@przeciek/engine';
import type { ComponentProps, ReactNode } from 'react';
import { teamName, text } from '../text';
import s from './ui.module.css';

export { s as ui };

export function Screen({ team, children }: { team?: Team | undefined; children: ReactNode }) {
  return (
    <main className={s.screen} data-team={team}>
      {children}
    </main>
  );
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={s.heading}>
      <h1 className={s.title}>{title}</h1>
      {children && <p className={s.muted}>{children}</p>}
    </header>
  );
}

export function Button({ ghost, ...props }: ComponentProps<'button'> & { ghost?: boolean }) {
  return <button type="button" className={`${s.button} ${ghost ? s.ghost : ''}`} {...props} />;
}

export function LinkButton(props: ComponentProps<'button'>) {
  return <button type="button" className={s.link} {...props} />;
}

export function TeamLabel({ team }: { team: Team }) {
  return (
    <span className={s.team} data-team={team}>
      {teamName[team]}
    </span>
  );
}

function ScoreRow({ label, value }: { label: string; value: number }) {
  return (
    <div className={s.scoreRow}>
      <span>{label}</span>
      <span className={s.value}>
        {value}
        <span className={s.pips} aria-hidden="true">
          {Array.from({ length: POINTS_TO_END }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: stała liczba kresek
            <i key={i} data-on={i < value} />
          ))}
        </span>
      </span>
    </div>
  );
}

export function ScoreCard({
  team,
  score,
  children,
}: {
  team: Team;
  score: Score;
  children?: ReactNode;
}) {
  return (
    <section className={s.score} data-team={team} aria-label={teamName[team]}>
      <TeamLabel team={team} />
      <ScoreRow label={text.leaks} value={score.leaks} />
      <ScoreRow label={text.slips} value={score.slips} />
      {children}
    </section>
  );
}
