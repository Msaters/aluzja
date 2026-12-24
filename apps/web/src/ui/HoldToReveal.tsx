import { type ReactNode, useEffect, useState } from 'react';
import { text } from '../text';
import { Icon } from './Icon';
import { ui } from './ui';

const FIELDS = [1, 2, 3, 4];

interface HoldToRevealProps {
  /** Ile pól ma sekret: cztery hasła albo trzy numery. */
  count: 3 | 4;
  onSeen?: () => void;
  children: ReactNode;
}

/**
 * Pokazuje sekret tylko podczas trzymania przycisku. Poza tym sekretu nie ma nawet w drzewie
 * strony. Znika też, gdy strona traci fokus albo gaśnie ekran.
 */
export function HoldToReveal({ count, onSeen, children }: HoldToRevealProps) {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!held) return;
    const cover = () => setHeld(false);
    window.addEventListener('blur', cover);
    window.addEventListener('pagehide', cover);
    document.addEventListener('visibilitychange', cover);
    return () => {
      window.removeEventListener('blur', cover);
      window.removeEventListener('pagehide', cover);
      document.removeEventListener('visibilitychange', cover);
    };
  }, [held]);

  const show = () => {
    setHeld(true);
    onSeen?.();
  };
  const cover = () => setHeld(false);
  const isPressKey = (key: string) => key === ' ' || key === 'Enter';

  return (
    <div className={ui.hold}>
      <div className={ui.secret} aria-live="polite">
        {held ? (
          children
        ) : (
          <div className={ui.covered}>
            <ol className={ui.list} data-what={count === 4 ? 'topics' : 'code'} aria-hidden="true">
              {FIELDS.slice(0, count).map((n) => (
                <li key={n} data-n={count === 4 ? n : undefined} />
              ))}
            </ol>
            <p>
              <Icon name="hidden" />
              {text.covered}
            </p>
          </div>
        )}
      </div>
      <button
        type="button"
        className={`${ui.button} ${ui.holdButton}`}
        aria-pressed={held}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          show();
        }}
        onPointerUp={cover}
        onPointerCancel={cover}
        onLostPointerCapture={cover}
        onKeyDown={(e) => {
          if (!isPressKey(e.key)) return;
          e.preventDefault();
          if (!e.repeat) show();
        }}
        onKeyUp={(e) => isPressKey(e.key) && cover()}
        onBlur={cover}
        onContextMenu={(e) => e.preventDefault()}
      >
        {held ? text.holding : text.hold}
      </button>
    </div>
  );
}
