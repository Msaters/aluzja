import { type Rules, type Score, TEAMS, type Team } from '@przeciek/engine';
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import { play } from '../sound/player';
import { text } from '../text';
import { CRESTS, HIT, words } from '../wording';
import { Icon, type IconName } from './Icon';
import { useTeamNames } from './teamNames';
import s from './ui.module.css';

export { s as ui };

interface ScreenProps {
  team?: Team | undefined;
  /** Na szerokim ekranie zostawia miejsce na dwie kolumny. */
  wide?: boolean;
  /** Na szerokim ekranie opis i przyciski są po lewej, a pola po prawej na całą wysokość. */
  split?: boolean;
  children: ReactNode;
}

export function Screen({ team, wide, split, children }: ScreenProps) {
  return (
    <main className={s.screen} data-team={team} data-wide={wide} data-split={split}>
      {children}
    </main>
  );
}

/** Ptaszek w polu wyboru. Czy jest widoczny, decyduje kolor. */
export function Tick() {
  return (
    <svg width="28" height="28" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M4 10.5l4 4 8-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Ustawienia, które należą do siebie, w jednej ramce. */
export function Group({ children }: { children: ReactNode }) {
  return <div className={s.group}>{children}</div>;
}

/** Pasek z głównym przyciskiem, który zostaje na dole ekranu przy przewijaniu. */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className={s.actionBar}>{children}</div>;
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

/** Co trzeba poprawić. Pojawia się z dźwiękiem, bo łatwo je przeoczyć pod klawiaturą. */
export function Problem({ plain, children }: { plain?: boolean; children: ReactNode }) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: nowa treść to nowy problem
  useEffect(() => play('oops'), [children]);
  return (
    <p className={plain ? undefined : s.problem} role="alert">
      {children}
    </p>
  );
}

export function LinkButton(props: ComponentProps<'button'>) {
  return <button type="button" data-sound="menu" className={s.link} {...props} />;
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
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    play('open');
  }, []);
  return (
    <dialog
      ref={dialog}
      className={s.sheet}
      data-wide={wide}
      aria-label={title}
      onClose={() => {
        play('close');
        onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        {aside}
        <SmallButton onClick={() => dialog.current?.close()}>{text.close}</SmallButton>
      </header>
      {children}
    </dialog>
  );
}

/** Przycisk paska, który na wąskim ekranie pokazuje samą ikonę. */
export function BarButton({
  icon,
  children,
  ...props
}: ComponentProps<'button'> & { icon: 'book'; children: string }) {
  return (
    <button
      type="button"
      data-sound="menu"
      className={`${s.smallButton} ${s.barButton}`}
      aria-label={children}
      {...props}
    >
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

export function SmallButton(props: ComponentProps<'button'>) {
  return <button type="button" data-sound="menu" className={s.smallButton} {...props} />;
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
      <Crest team={team} />
      <span>{name}</span>
    </span>
  );
}

/** Znak drużyny. Różni się kształtem, a nie tylko kolorem. */
export function Crest({ team }: { team: Team }) {
  return (
    <span className={s.crest} data-team={team} aria-hidden="true">
      <Icon name={CRESTS[team]} />
    </span>
  );
}

function Pips({ icon, value, limit }: { icon: IconName; value: number; limit: number }) {
  // Przy wysokich limitach znaczki nie zmieściłyby się w pasku telefonu.
  if (limit > 2)
    return (
      <span>
        <Icon name={icon} />
        {value}
      </span>
    );
  return (
    <span>
      {Array.from({ length: limit }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: znaczki nie zmieniają kolejności
        <i key={i} data-on={i < value}>
          <Icon name={icon} />
        </i>
      ))}
    </span>
  );
}

interface ScoreView {
  score: Readonly<Record<Team, Score>>;
  rules: Rules;
}

/** Wynik obu drużyn w pasku nad grą. */
export function ScoreLine({ view: { score, rules } }: { view: ScoreView }) {
  const names = useTeamNames();
  return (
    <div className={s.scoreLine}>
      {TEAMS.map((team) => {
        const { leaks, slips } = score[team];
        return (
          <span
            key={team}
            role="img"
            aria-label={words.scoreLine(
              names[team].name,
              text.ofLimit(leaks, rules.leaks),
              text.ofLimit(slips, rules.slips),
            )}
          >
            <Crest team={team} />
            <Pips icon={HIT} value={leaks} limit={rules.leaks} />
            <Pips icon="cross" value={slips} limit={rules.slips} />
          </span>
        );
      })}
    </div>
  );
}

/** Tyle liter mieści się w jednym rzędzie na telefonie. Dłuższe opcje są osobnymi przyciskami. */
const MAX_JOINED = 26;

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
  const letters = options.map(show).join('').length;
  return (
    <div
      className={s.choices}
      data-joined={letters <= MAX_JOINED}
      data-short={letters <= options.length}
    >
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
  view: ScoreView;
  children?: ReactNode;
}) {
  const score = view.score[team];
  const { name } = useTeamNames()[team];
  return (
    <section className={s.score} data-team={team} aria-label={name}>
      <TeamLabel team={team} />
      {view.rules.scoring !== 'none' && (
        <>
          <ScoreRow label={words.leaks} value={score.leaks} limit={view.rules.leaks} />
          <ScoreRow label={words.slips} value={score.slips} limit={view.rules.slips} />
        </>
      )}
      {children}
    </section>
  );
}
