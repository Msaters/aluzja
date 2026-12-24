import { type ReactNode, useState } from 'react';
import { text } from '../text';
import { Icon } from '../ui/Icon';
import { useWording } from '../ui/theme';
import { LinkButton, Sheet } from '../ui/ui';
import { Entries } from './Entries';
import s from './HowTo.module.css';

const { example } = text;

/** Skojarzenia z numerami, które ktoś do nich dopasował. */
function Guess({ code, label, done }: { code: readonly number[]; label: string; done: ReactNode }) {
  return (
    <div className={s.guess} role="img" aria-label={label}>
      {example.clues.map((clue, i) => (
        <div key={clue} className={s.pick}>
          <span>{clue}</span>
          <b data-n={code[i]}>{code[i]}</b>
        </div>
      ))}
      <p>{done}</p>
    </div>
  );
}

/** Zasady na jednym przykładzie, pokazane tymi samymi kartami, których używa gra. */
function Example() {
  const words = useWording();
  const steps = [
    {
      body: words.howTo.topics,
      picture: (
        <div className={s.topics} role="img" aria-label={example.topicsLabel}>
          {example.topics.map((topic, i) => (
            <div key={topic} className={s.card} data-n={i + 1}>
              <b>{i + 1}</b>
              <span>{topic}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      body: words.howTo.code,
      picture: (
        <div className={s.code} role="img" aria-label={example.codeLabel}>
          {example.code.map((n, i) => (
            <div key={n}>
              <b className={s.card} data-n={n}>
                {n}
              </b>
              <span className={s.says}>{example.clues[i]}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      body: words.howTo.own,
      picture: (
        <Guess
          code={example.code}
          label={example.ownLabel}
          done={
            <>
              <Icon name="check" />
              {words.howTo.ownDone}
            </>
          }
        />
      ),
    },
    {
      team: 'evening',
      body: words.howTo.rivals,
      picture: (
        <Guess
          code={example.rivalGuess}
          label={example.rivalsLabel}
          done={
            <>
              <Icon name="cross" />
              {words.howTo.rivalsDone}
            </>
          }
        />
      ),
    },
    {
      body: words.howTo.tip,
      picture: (
        <div className={s.end}>
          <p>
            <Icon name={words.plusIcon} />
            <Icon name={words.plusIcon} />
            {words.howTo.win}
          </p>
          <p>
            <Icon name="cross" />
            <Icon name="cross" />
            {words.howTo.lose}
          </p>
        </div>
      ),
    },
  ];
  return (
    <ol className={s.steps}>
      {steps.map(({ team = 'morning', body, picture }, i) => (
        <li key={body} data-team={team}>
          <h3>
            <span>{i + 1}</span>
            {example.steps[i]}
          </h3>
          <p>{body}</p>
          {picture}
        </li>
      ))}
    </ol>
  );
}

/** Zasady w oknie. Otwiera je link albo przycisk podany w `trigger`. */
export function HowTo({ trigger }: { trigger?: (open: () => void) => ReactNode }) {
  const words = useWording();
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger ? (
        trigger(() => setOpen(true))
      ) : (
        <LinkButton onClick={() => setOpen(true)}>{text.howTo}</LinkButton>
      )}
      {open && (
        <Sheet title={text.howTo} wide onClose={() => setOpen(false)}>
          <Example />
          <details className={s.details}>
            <summary>{text.details}</summary>
            <Entries entries={words.rules} />
          </details>
        </Sheet>
      )}
    </>
  );
}
