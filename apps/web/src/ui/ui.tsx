import type { Limits, Score, Team } from '@przeciek/engine';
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

interface DigitsProps {
  options: readonly number[];
  value: number | null;
  label: (n: number) => string;
  onPick: (n: number) => void;
}

/** Rząd cyfr, z których wybiera się jedną. */
export function Digits({ options, value, label, onPick }: DigitsProps) {
  return (
    <div className={s.digits}>
      {options.map((n) => (
        <button
          type="button"
          key={n}
          className={s.digit}
          aria-pressed={value === n}
          aria-label={label(n)}
          onClick={() => onPick(n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

function ScoreRow({ label, value, limit }: { label: string; value: number; limit: number }) {
  return (
    <div className={s.scoreRow}>
      <span>{label}</span>
      <span className={s.value}>
        {value}
        <span className={s.pips} aria-hidden="true">
          {Array.from({ length: limit }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: kreski nie zmieniają kolejności
            <i key={i} data-on={i < value} />
          ))}
        </span>
      </span>
    </div>
  );
}

export function ScoreCard({
  team,
  view,
  children,
}: {
  team: Team;
  view: { score: Readonly<Record<Team, Score>>; limits: Limits };
  children?: ReactNode;
}) {
  const score = view.score[team];
  return (
    <section className={s.score} data-team={team} aria-label={teamName[team]}>
      <TeamLabel team={team} />
      <ScoreRow label={text.leaks} value={score.leaks} limit={view.limits.leaks} />
      <ScoreRow label={text.slips} value={score.slips} limit={view.limits.slips} />
      {children}
    </section>
  );
}
