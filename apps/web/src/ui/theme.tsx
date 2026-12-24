import { DEFAULT_RULES, NO_TEAM_NAMES, type TeamNames, type Theme } from '@przeciek/engine';
import { createContext, type ReactNode, useContext } from 'react';
import { teamNamesOf, wordingOf } from '../themes';

const TeamNamesContext = createContext(teamNamesOf(NO_TEAM_NAMES, DEFAULT_RULES.theme));
const WordingContext = createContext(wordingOf(DEFAULT_RULES.theme));

/** Nazwy drużyn z trwającej partii. Poza nią są domyślne. */
export const useTeamNames = () => useContext(TeamNamesContext);
/** Słowa z motywu trwającej partii. */
export const useWording = () => useContext(WordingContext);

interface GameThemeProps {
  theme: Theme;
  teamNames: TeamNames;
  children: ReactNode;
}

export function GameTheme({ theme, teamNames, children }: GameThemeProps) {
  return (
    <WordingContext value={wordingOf(theme)}>
      <TeamNamesContext value={teamNamesOf(teamNames, theme)}>{children}</TeamNamesContext>
    </WordingContext>
  );
}
