import type { Rules, Score, Team } from '@przeciek/engine';
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import { text } from '../text';
import { useTeamNames } from './teamNames';
import s from './ui.module.css';

export { s as ui };

interface ScreenProps {
  team?: Team | undefined;
  /** Na szerokim ekranie zostawia miejsce na dwie kolumny. */
  wide?: boolean;
  children: ReactNode;
}

export function Screen({ team, wide, children }: ScreenProps) {
  return (
    <main className={s.screen} data-team={team} data-wide={wide}>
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

interface SheetProps {
  title: string;
  /** Na szerokim ekranie zostawia miejsce na dwie kolumny. */
  wide?: boolean;
  /** Dodatek w nagłówku, na przykład zegar. */
  aside?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** Okno na wierzchu. Ekran pod spodem zostaje, razem ze wszystkim, co jest na nim wpisane. */
export function Sheet({ title, wide, aside, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={s.sheet} data-wide={wide} aria-label={title} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        {aside}
        <SmallButton onClick={() => dialog.current?.close()}>{text.close}</SmallButton>
      </header>
      {children}
    </dialog>
  );
}

export function SmallButton(props: ComponentProps<'button'>) {
  return <button type="button" className={s.smallButton} {...props} />;
}

interface ConfirmLinkProps {
  label: string;
  ask: string;
  onYes: () => void;
}

/** Wyjście, które pyta, zanim zadziała. */
export function ConfirmLink({ label, ask, onYes }: ConfirmLinkProps) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <LinkButton onClick={() => setAsking(true)}>{label}</LinkButton>;
  return (
    <section className={s.confirm} aria-label={label}>
      <p className={s.muted}>{ask}</p>
      <Button onClick={() => setAsking(false)}>{text.stay}</Button>
      <Button ghost onClick={onYes}>
        {text.quit}
      </Button>
    </section>
  );
}

export function TeamLabel({ team }: { team: Team }) {
  const { name } = useTeamNames()[team];
  return (
    <span className={s.team} data-team={team}>
      {name}
    </span>
  );
}

interface ChoiceProps<T extends string | number | boolean> {
  options: readonly T[];
  value: T | null;
  /** Pełna nazwa dla czytników ekranu. */
  label: (option: T) => string;
  /** Tekst na przycisku. Domyślnie sama wartość. */
  show?: (option: T) => string;
  onPick: (option: T) => void;
}

/** Rząd przycisków, z których wybiera się jeden. */
export function Choice<T extends string | number | boolean>({
  options,
  value,
  label,
  show = String,
  onPick,
}: ChoiceProps<T>) {
  return (
    <div className={s.choices}>
      {options.map((option) => (
        <button
          type="button"
          key={String(option)}
          className={s.choice}
          aria-pressed={value === option}
          aria-label={label(option)}
          onClick={() => onPick(option)}
        >
          {show(option)}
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
  view: { score: Readonly<Record<Team, Score>>; rules: Rules };
  children?: ReactNode;
}) {
  const score = view.score[team];
  const { name } = useTeamNames()[team];
  return (
    <section className={s.score} data-team={team} aria-label={name}>
      <TeamLabel team={team} />
      {view.rules.scoring !== 'none' && (
        <>
          <ScoreRow label={text.leaks} value={score.leaks} limit={view.rules.leaks} />
          <ScoreRow label={text.slips} value={score.slips} limit={view.rules.slips} />
        </>
      )}
      {children}
    </section>
  );
}
