import type { Draft } from '@przeciek/engine';
import { type CSSProperties, type ReactNode, useId } from 'react';
import { usePlacement } from '../game/placement';
import { text } from '../text';
import s from './Board.module.css';

const NUMBERS = [1, 2, 3, 4];

/** Długość, od której zależy wielkość liter: najdłuższe słowo albo ułamek całego tropu. */
const fit = (clue: string, lines: number) =>
  ({
    '--n': Math.max(5, Math.ceil(clue.length / lines), ...clue.split(' ').map((w) => w.length)),
  }) as CSSProperties;

export interface Slot {
  /** Temat numeru, jeśli wolno go tu pokazać. */
  readonly topic: string | null;
  /** Tropy podane wcześniej do tego numeru. */
  readonly earlier: string;
}

interface BoardProps {
  draft: Draft;
  /** Treść tropów, gdy są zapisane w aplikacji. */
  clues?: readonly (string | null)[];
  /** Co wiadomo o numerach. Bez tego widać same cyfry. */
  slots?: readonly Slot[];
  onPick: (slot: number, value: number | null) => void;
  /** Przycisk zatwierdzenia. */
  children: ReactNode;
}

/** Trzy tropy i cztery numery. Stuknięcie w numer kładzie na nim trop, który jest na wierzchu. */
export function Board({ draft: saved, clues, slots, onPick, children }: BoardProps) {
  const { draft, active, take, tap } = usePlacement(saved, onPick);
  const id = useId();
  const clueText = (slot: number) =>
    clues ? (clues[slot] ?? text.online.noClue) : text.clue(slot + 1);
  const big = active === null ? draft.join('-') : clueText(active);
  return (
    <div className={s.board}>
      <div className={s.stage} data-part="stage">
        <p className={s.big} style={fit(big, 2)}>
          {big}
        </p>
        {/* biome-ignore lint/a11y/useSemanticElements: to nie jest grupa pól formularza */}
        <div className={s.clues} role="group" aria-label={text.board.clues}>
          {draft.map((n, slot) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
              key={slot}
              className={s.clue}
              data-n={n}
              data-active={slot === active}
            >
              <span className={s.token}>{n}</span>
              <span className={s.word} style={fit(clueText(slot), 3)}>
                {clueText(slot)}
              </span>
              <button
                type="button"
                className={s.hit}
                aria-current={slot === active}
                aria-label={text.board.clue(slot + 1, clues ? clueText(slot) : null, n)}
                onClick={() => take(slot)}
              />
            </div>
          ))}
        </div>
        {children}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: to nie jest grupa pól formularza */}
      <div
        className={s.tiles}
        data-part="tiles"
        role="group"
        aria-label={text.board.numbers}
        data-bare={slots === undefined}
      >
        {NUMBERS.map((n) => {
          const lying = draft.indexOf(n);
          const slot = lying >= 0 ? lying : active;
          const known = slots?.[n - 1];
          return (
            <div key={n} className={s.tile} data-n={n} data-taken={lying >= 0}>
              <b>{n}</b>
              {known && (
                <span id={`${id}-${n}`} className={s.known}>
                  {/* U rywali tematu nie znamy, więc najważniejsze są ich wcześniejsze tropy. */}
                  <strong data-unknown={!known.topic && !known.earlier}>
                    {known.topic ?? (known.earlier || text.board.unknown)}
                  </strong>
                  {known.topic && known.earlier && <span>{known.earlier}</span>}
                </span>
              )}
              {lying >= 0 && <span className={s.lying}>{clueText(lying)}</span>}
              <button
                type="button"
                className={s.hit}
                aria-pressed={lying >= 0}
                aria-label={slot === null ? text.topic(n) : `${text.clue(slot + 1)}: ${n}`}
                aria-describedby={known && `${id}-${n}`}
                disabled={slot === null}
                onClick={() => tap(n)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
