import { THEMES, type Theme } from '@przeciek/engine';
import { text } from '../text';
import { wordingOf } from '../themes';
import { Icon } from '../ui/Icon';
import { useWording } from '../ui/theme';
import { Choice, Crest, ui } from '../ui/ui';
import s from './ThemeSetting.module.css';

interface ThemeSettingProps {
  theme: Theme;
  onPick: (theme: Theme) => void;
}

const nameOf = (theme: Theme) => wordingOf(theme).name;

/** Motyw całej partii z podglądem znaków drużyn oraz nazw plusa i minusa. */
export function ThemeSetting({ theme, onPick }: ThemeSettingProps) {
  const words = useWording();
  return (
    <section className={ui.setting} aria-label={text.theme}>
      <h2>{text.theme}</h2>
      <p className={ui.muted}>{words.tag}</p>
      <Choice
        options={THEMES}
        value={theme}
        label={(option) => `${text.theme}: ${nameOf(option)}`}
        show={nameOf}
        onPick={onPick}
      />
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
    </section>
  );
}
