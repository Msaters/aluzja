import { NO_TEAM_NAMES } from '@przeciek/engine';
import { createContext, useContext } from 'react';
import { teamNamesOf } from '../wording';

/** Nazwy drużyn z trwającej partii. Poza nią są domyślne. */
export const TeamNamesContext = createContext(teamNamesOf(NO_TEAM_NAMES));
export const useTeamNames = () => useContext(TeamNamesContext);
