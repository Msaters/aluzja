import { MAX_LIMIT, MIN_LIMIT, type Rules, type Scoring } from '@przeciek/engine';
import { useState } from 'react';
import { text } from '../text';
import { Button, Choice, Heading, LinkButton, Screen, ui } from '../ui/ui';

const LIMITS = Array.from({ length: MAX_LIMIT - MIN_LIMIT + 1 }, (_, i) => MIN_LIMIT + i);

const SCORING: readonly Scoring[] = ['marks', 'guesses', 'none'];

interface SettingProps<T extends string | number | boolean> {
  title: string;
  note: string;
  options: readonly T[];
  show?: (option: T) => string;
  value: T;
  onPick: (value: T) => void;
}

function Setting<T extends string | number | boolean>({
  title,
  note,
  options,
  show = String,
  value,
  onPick,
}: SettingProps<T>) {
  return (
    <section className={ui.setting} aria-label={title}>
      <h2>{title}</h2>
      <p className={ui.muted}>{note}</p>
      <Choice
        options={options}
        value={value}
        label={(option) => `${title}: ${show(option)}`}
        show={show}
        onPick={onPick}
      />
    </section>
  );
}

interface SettingsProps {
  initial: Rules;
  onStart: (rules: Rules) => void;
  onBack: () => void;
}

/** Zasady wybierane przed startem. Obowiązują całą partię i rewanże. */
export function Settings({ initial, onStart, onBack }: SettingsProps) {
  const [rules, setRules] = useState(initial);
  const change = (patch: Partial<Rules>) => setRules({ ...rules, ...patch });
  return (
    <Screen>
      <Heading title={text.settingsTitle} />
      <Setting
        title={text.scoring}
        note={text.scoringNotes[rules.scoring]}
        options={SCORING}
        show={(scoring) => text.scoringNames[scoring]}
        value={rules.scoring}
        onPick={(scoring) => change({ scoring })}
      />
      {rules.scoring !== 'none' &&
        (['leaks', 'slips'] as const).map((kind) => (
          <Setting
            key={kind}
            title={text.limit[kind]}
            note={text.limitNote[kind]}
            options={LIMITS}
            value={rules[kind]}
            onPick={(n) => change({ [kind]: n })}
          />
        ))}
      <Setting
        title={text.rivalsFrom}
        note={text.rivalsFromNote}
        options={[1, 2] as const}
        value={rules.rivalsFrom}
        onPick={(rivalsFrom) => change({ rivalsFrom })}
      />
      <Setting
        title={text.informerSees}
        note={text.informerSeesNote}
        options={[true, false]}
        show={(numbersOnly) => (numbersOnly ? text.numbersOnly : text.numbersAndTopics)}
        value={rules.numbersOnly}
        onPick={(numbersOnly) => change({ numbersOnly })}
      />
      <div className={ui.actions}>
        <Button onClick={() => onStart(rules)}>{text.startGame}</Button>
        <LinkButton onClick={onBack}>{text.back}</LinkButton>
      </div>
    </Screen>
  );
}
