import { type Draft, isComplete } from '@przeciek/engine';
import { type CSSProperties, type RefObject, useEffect, useId, useRef } from 'react';
import { usePlacement } from '../game/placement';
import { text } from '../text';
import { Button } from '../ui/ui';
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
  confirmLabel: string;
  onConfirm: () => void;
}

interface Keys {
  type: (value: number) => void;
  undo: () => void;
  confirm: () => void;
}

/** Numery z klawiatury: 1–4 kładzie trop, Backspace cofa, a Enter zatwierdza cały typ. */
function useKeys(board: RefObject<HTMLElement | null>, keys: Keys) {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    // Enter na przycisku wybranym myszą albo Tabem ma nacisnąć ten przycisk, a nie zatwierdzić typ.
    let typing = false;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (target.closest('input, textarea') || document.querySelector('dialog[open]')) return;
      const number = NUMBERS.includes(Number(e.key));
      if (number || e.key === 'Backspace') {
        e.preventDefault();
        typing = true;
        // Ramka na polu klikniętym wcześniej myliłaby się z wyborem z klawiatury.
        if (board.current?.contains(target)) target.blur();
        if (number) latest.current.type(Number(e.key));
        else latest.current.undo();
      } else if (e.key === 'Enter' && (typing || target === document.body)) {
        e.preventDefault();
        latest.current.confirm();
      } else if (e.key === 'Tab') typing = false;
    };
    const onPointer = () => {
      typing = false;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [board]);
}

/** Trzy tropy i cztery numery. Stuknięcie w numer kładzie na nim trop, który jest na wierzchu. */
export function Board({ draft: saved, clues, slots, onPick, confirmLabel, onConfirm }: BoardProps) {
  const placement = usePlacement(saved, onPick);
  const { draft, active, take, tap } = placement;
  const ready = isComplete(saved);
  const board = useRef<HTMLDivElement>(null);
  useKeys(board, { ...placement, confirm: () => ready && onConfirm() });
  const id = useId();
  const clueText = (slot: number) =>
    clues ? (clues[slot] ?? text.online.noClue) : (text.spoken[slot] ?? '');
  const big = active === null ? draft.join('-') : clueText(active);
  return (
    <div className={s.board} ref={board}>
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
        <Button disabled={!ready} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <p className={s.keys}>{text.board.keys}</p>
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
                aria-keyshortcuts={String(n)}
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
