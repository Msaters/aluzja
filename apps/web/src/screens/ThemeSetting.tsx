import { NO_TEAM_NAMES, THEMES, type Theme } from '@przeciek/engine';
import { useState } from 'react';
import { text } from '../text';
import { wordingOf } from '../themes';
import { Icon } from '../ui/Icon';
import { GameTheme } from '../ui/theme';
import { loadTheme, saveTheme } from '../ui/themeChoice';
import { Crest, ui } from '../ui/ui';
import s from './ThemeSetting.module.css';

/** Motyw słów w opcjach strony, z podglądem znaków drużyn oraz nazw plusa i minusa. */
export function ThemeSetting() {
  const [theme, setTheme] = useState(loadTheme);
  const words = wordingOf(theme);
  return (
    <section className={ui.setting} aria-label={text.theme}>
      <label className={s.pick}>
        <span>{text.theme}</span>
        <select
          value={theme}
          onChange={(e) => {
            const next = e.target.value as Theme;
            setTheme(next);
            saveTheme(next);
          }}
        >
          {THEMES.map((option) => (
            <option key={option} value={option}>
              {wordingOf(option).name}
            </option>
          ))}
        </select>
      </label>
      <p className={ui.muted}>{text.themeNote}</p>
      <GameTheme theme={theme} teamNames={NO_TEAM_NAMES}>
        <p className={s.preview}>
          <Crest team="morning" />
          <Crest team="evening" />
          <span>
            <Icon name={words.plusIcon} />
            {text.themePlus(words.plus)}
          </span>
          <span>
            <Icon name="cross" />
            {text.themeMinus(words.minus)}
          </span>
        </p>
      </GameTheme>
    </section>
  );
}
