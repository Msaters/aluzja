import {
  MAX_LIMIT,
  MAX_NAME_LENGTH,
  MIN_LIMIT,
  NO_TEAM_NAMES,
  type Rules,
  type Scoring,
  sameTeamNames,
  TEAMS,
  type TeamNames,
  tidy,
} from '@przeciek/engine';
import { useState } from 'react';
import { text } from '../text';
import { teamNamesOf } from '../themes';
import { LookSetting, ModeSwitch } from '../ui/LookSetting';
import { GameTheme, useWording } from '../ui/theme';
import { ActionBar, Button, Choice, Group, Heading, LinkButton, Screen, ui } from '../ui/ui';
import { PackSetting } from './PackSetting';
import s from './Settings.module.css';
import { ThemeSetting } from './ThemeSetting';

const LIMITS = Array.from({ length: MAX_LIMIT - MIN_LIMIT + 1 }, (_, i) => MIN_LIMIT + i);

const SCORING: readonly Scoring[] = ['marks', 'guesses', 'none'];

export interface SettingProps<T extends string | number | boolean> {
  title: string;
  note: string;
  options: readonly T[];
  show?: (option: T) => string;
  value: T;
  onPick: (value: T) => void;
}

export function Setting<T extends string | number | boolean>({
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

interface RulesFormProps {
  rules: Rules;
  /** Przez internet punkty zawsze liczy aplikacja, a informator pisze tropy przy tematach. */
  online?: boolean;
  onChange: (rules: Rules) => void;
}

/** Zasady wybierane przed startem. Obowiązują całą partię i rewanże. */
export function RulesForm({ rules, online = false, onChange }: RulesFormProps) {
  const words = useWording();
  const change = (patch: Partial<Rules>) => onChange({ ...rules, ...patch });
  return (
    <>
      <Group>
        <PackSetting packs={rules.packs} onChange={(packs) => change({ packs })} />
      </Group>
      <Group>
        {!online && (
          <Setting
            title={text.scoring}
            note={words.scoringNotes[rules.scoring]}
            options={SCORING}
            show={(scoring) => text.scoringNames[scoring]}
            value={rules.scoring}
            onPick={(scoring) => change({ scoring })}
          />
        )}
        {rules.scoring !== 'none' &&
          (['leaks', 'slips'] as const).map((kind) => (
            <Setting
              key={kind}
              title={words.limit[kind]}
              note={words.limitNote[kind]}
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
        {!online && (
          <Setting
            title={words.informerSees}
            note={text.informerSeesNote}
            options={[true, false]}
            show={(numbersOnly) => (numbersOnly ? text.numbersOnly : text.numbersAndTopics)}
            value={rules.numbersOnly}
            onPick={(numbersOnly) => change({ numbersOnly })}
          />
        )}
      </Group>
    </>
  );
}

interface SettingsProps {
  initial: Rules;
  initialNames: TeamNames;
  confirmLabel: string;
  onConfirm: (rules: Rules, teamNames: TeamNames) => void;
  onBack: () => void;
}

export function Settings({
  initial,
  initialNames,
  confirmLabel,
  onConfirm,
  onBack,
}: SettingsProps) {
  const [rules, setRules] = useState(initial);
  const [names, setNames] = useState(initialNames);
  const defaults = teamNamesOf(NO_TEAM_NAMES, rules.theme);
  const cleaned = {
    morning: tidy(names.morning ?? '') || null,
    evening: tidy(names.evening ?? '') || null,
  };
  const same = sameTeamNames(cleaned);
  return (
    <GameTheme theme={rules.theme} teamNames={cleaned}>
      <Screen wide>
        <div className={ui.bar}>
          <LinkButton onClick={onBack}>{text.back}</LinkButton>
          <ModeSwitch />
        </div>
        <Heading title={text.settingsTitle} />
        <div className={ui.columns}>
          <div className={ui.column}>
            <Group>
              {' '}
              <LookSetting />
            </Group>
            <Group>
              <ThemeSetting theme={rules.theme} onPick={(theme) => setRules({ ...rules, theme })} />
              <section className={ui.setting} aria-label={text.teamNames}>
                <h2>{text.teamNames}</h2>
                <p className={ui.muted}>{text.teamNamesNote}</p>
                <div className={s.names}>
                  {TEAMS.map((team) => (
                    <label key={team} className={ui.field}>
                      {text.teamNameField[team]}
                      <input
                        value={names[team] ?? ''}
                        placeholder={defaults[team].name}
                        maxLength={MAX_NAME_LENGTH}
                        autoComplete="off"
                        onChange={(e) => setNames({ ...names, [team]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                {same && (
                  <p className={ui.problem} role="alert">
                    {text.sameTeamNames}
                  </p>
                )}
              </section>
            </Group>
          </div>
          <div className={ui.column}>
            {' '}
            <RulesForm rules={rules} onChange={setRules} />
          </div>
        </div>{' '}
        <ActionBar>
          <Button disabled={same} onClick={() => onConfirm(rules, cleaned)}>
            {confirmLabel}
          </Button>
        </ActionBar>
      </Screen>
    </GameTheme>
  );
}
