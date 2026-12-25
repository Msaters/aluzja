import { useState } from 'react';
import { sendRatings } from '../server';
import { play } from '../sound/player';
import { text } from '../text';
import { Button, Choice, Problem, Sheet, ui } from '../ui/ui';
import s from './RateWords.module.css';

type Status = 'editing' | 'sending' | 'failed' | 'sent';

/** Ocenia się tylko te hasła, o których ktoś ma zdanie. */
export function RateWords({ words }: { words: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const [votes, setVotes] = useState<Readonly<Record<string, boolean | null>>>({});
  const [status, setStatus] = useState<Status>('editing');
  const given = words.flatMap((word) => {
    const good = votes[word];
    return typeof good === 'boolean' ? [{ word, good }] : [];
  });
  const send = async () => {
    setStatus('sending');
    const saved = await sendRatings({ votes: given });
    setStatus(saved ? 'sent' : 'failed');
    if (!saved) return;
    setOpen(false);
    play('sent');
  };

  if (status === 'sent')
    return (
      <p className={ui.muted} role="status">
        {text.rate.thanks}
      </p>
    );
  return (
    <>
      <Button ghost onClick={() => setOpen(true)}>
        {text.rate.title}
      </Button>
      {open && (
        <Sheet title={text.rate.title} onClose={() => setOpen(false)}>
          <p className={ui.muted}>{text.rate.lead}</p>
          <ul className={s.words}>
            {words.map((word) => (
              <li key={word}>
                <span className={s.word}>{word}</span>
                <Choice
                  options={[true, false]}
                  value={votes[word] ?? null}
                  label={(good) => `${word}: ${good ? text.rate.good : text.rate.bad}`}
                  show={(good) => (good ? text.rate.good : text.rate.bad)}
                  // Drugie dotknięcie cofa ocenę.
                  onPick={(good) =>
                    setVotes({ ...votes, [word]: votes[word] === good ? null : good })
                  }
                />
              </li>
            ))}
          </ul>
          {status === 'failed' && <Problem>{text.rate.failed}</Problem>}
          <Button disabled={given.length === 0 || status === 'sending'} onClick={send}>
            {text.rate.send}
          </Button>
        </Sheet>
      )}
    </>
  );
}
