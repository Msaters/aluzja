export type Team = 'morning' | 'evening';
export type Mode = 'online' | 'live';
export type Phase = 'lobby' | 'clues' | 'guess' | 'reveal' | 'live' | 'tiebreak' | 'finished';

/** Trzy różne cyfry od 1 do 4 w kolejności podawania tropów. */
export type Code = readonly [number, number, number];
/** Typ w trakcie zaznaczania: puste miejsca to `null`. */
export type Draft = readonly (number | null)[];

/** Paczki haseł z `data/hasla.csv`, w kolejności pokazywania. */
export const PACKS = ['klasyczna', 'nowe', 'polska', 'postacie', 'dwa-slowa', 'trudne'] as const;
export type Pack = (typeof PACKS)[number];

export interface Word {
  readonly word: string;
  readonly category: string;
  readonly pack: Pack;
  /** Czy hasło ma kilka znaczeń albo utarte użycie przenośne. */
  readonly ambiguous: boolean;
  /** Hasła ze wspólnym oznaczeniem prowadzą do tych samych tropów, na przykład „zima” i „sanki”. */
  readonly twins: readonly string[];
}

export interface Player {
  readonly id: string;
  readonly name: string;
  readonly team: Team;
  readonly connected: boolean;
  /** Wpisany przez gospodarza: gra przy cudzym telefonie, więc nie ma swojego widoku. */
  readonly guest?: true;
}

/** `null` oznacza brak rozstrzygnięcia: nikt nie typował albo nie dopisano wyniku. */
export type Outcome = 'hit' | 'miss' | null;

/** Jak skończyło się odgadywanie jednego układu. */
export interface Outcomes {
  /** Czy redakcja odgadła własny układ. `miss` to wpadka. */
  readonly own: Outcome;
  /** Czy rywale odgadli układ. `hit` to przeciek na korzyść rywali. */
  readonly rival: Outcome;
}

/** Sekrety i typy jednej redakcji w bieżącej rundzie. */
export interface Turn {
  readonly code: Code;
  readonly informerId: string | null;
  readonly clues: readonly (string | null)[] | null;
  readonly ownDraft: Draft;
  readonly rivalDraft: Draft;
  readonly ownConfirmed: boolean;
  readonly rivalConfirmed: boolean;
  /** To, co gracze zaznaczyli sami. Liczy się tylko przy `marks`. */
  readonly marks: Outcomes;
  readonly revealed: boolean;
}

export interface Result extends Outcomes {
  readonly round: number;
  readonly team: Team;
  readonly code: Code;
  readonly clues: readonly (string | null)[] | null;
  readonly ownGuess: Draft;
  readonly rivalGuess: Draft;
}

export interface Score {
  readonly leaks: number;
  readonly slips: number;
}

/**
 * Kto liczy punkty: aplikacja z typów (`guesses`), gracze, którzy zaznaczają przeciek
 * i wpadkę (`marks`), albo nikt (`none`), bo aplikacja prowadzi samą rozgrywkę.
 */
export type Scoring = 'guesses' | 'marks' | 'none';

/** Zestawy słów, na początku zwykłe, a po nich motywy: jak w grze nazywają się drużyny, plusy, minusy i role. */
export const THEMES = [
  'zwykly',
  'przeciek',
  'trzy-po-trzy',
  'cynk',
  'podsluch',
  'zmowa',
  'wiatry',
  'golebnik',
  'drugie-dno',
] as const;
export type Theme = (typeof THEMES)[number];

/** To, co wybiera się przed startem. */
export interface Rules {
  /** Tryb online zawsze liczy z typów. */
  readonly scoring: Scoring;
  /** Ile przecieków wygrywa. */
  readonly leaks: number;
  /** Ile wpadek przegrywa. */
  readonly slips: number;
  /** Od której rundy rywale typują układ. W pierwszej mogą tylko strzelać. */
  readonly rivalsFrom: 1 | 2;
  /** Czy informator widzi same numery, bez swoich tematów obok. */
  readonly numbersOnly: boolean;
  /** Z których paczek losuje się tematy. Zmiana w trakcie partii działa od następnej. */
  readonly packs: readonly Pack[];
  /** Wspólny dla całego pokoju, żeby wszyscy mówili tymi samymi słowami. */
  readonly theme: Theme;
}

/** Nazwy wymyślone przez graczy. `null` oznacza nazwę domyślną. */
export type TeamNames = Readonly<Record<Team, string | null>>;

export type Winner = Team | 'draw';

/** Partia odłożona na czas powrotu do pokoju. Wraca się do niej w tym samym miejscu. */
export interface Paused
  extends Pick<
    State,
    'phase' | 'round' | 'topics' | 'turns' | 'active' | 'lastInformer' | 'results' | 'topicGuesses'
  > {
  /** Kto w niej grał, czyli zna hasła swojej drużyny i nie może przejść do drugiej. */
  readonly members: readonly Pick<Player, 'id' | 'name' | 'team'>[];
}

export interface State {
  readonly mode: Mode;
  readonly phase: Phase;
  readonly hostId: string;
  readonly players: readonly Player[];
  /** Limit czasu na ruch w sekundach; `null` wyłącza zegar. */
  readonly timerSec: number | null;
  readonly rules: Rules;
  readonly teamNames: TeamNames;
  /** Chwila (ms), po której serwer wyśle akcję `timeout`. */
  readonly deadline: number | null;
  readonly round: number;
  readonly topics: Readonly<Record<Team, readonly string[]>> | null;
  readonly turns: Readonly<Record<Team, Turn>> | null;
  /** Redakcja, której układ jest teraz odgadywany. Na żywo najpierw gra cała jej tura. */
  readonly active: Team;
  readonly lastInformer: Readonly<Record<Team, string | null>>;
  readonly results: readonly Result[];
  readonly topicGuesses: Readonly<Record<Team, readonly string[] | null>>;
  readonly winner: Winner | null;
  /** Hasła użyte w tym pokoju, pomijane przy rewanżu, dopóki starcza nowych. */
  readonly usedWords: readonly string[];
  /** Tylko w lobby, gdy gospodarz przerwał partię. */
  readonly paused: Paused | null;
  /** Kiedy (ms) ktoś ostatnio ruszył grę do przodu. */
  readonly movedAt: number | null;
}

export type Action =
  | { type: 'join'; id: string; name: string }
  | { type: 'leave'; id: string }
  | { type: 'setConnected'; id: string; connected: boolean }
  | { type: 'switchTeam'; id: string; team: Team }
  /** Zmienia nazwę własnej drużyny. Pusta przywraca domyślną. */
  | { type: 'setTeamName'; id: string; name: string }
  | { type: 'setMode'; id: string; mode: Mode }
  | { type: 'setTimer'; id: string; seconds: number | null }
  | { type: 'setRules'; id: string; rules: Rules }
  | { type: 'start'; id: string }
  | { type: 'submitClues'; id: string; clues: readonly string[] }
  | { type: 'remove'; id: string; playerId: string }
  /** Na żywo gospodarz może wpisać osoby, które nie mają własnego telefonu. */
  | { type: 'addGuest'; id: string; team: Team; name: string }
  | { type: 'replaceInformer'; team: Team }
  | { type: 'replaceHost' }
  | { type: 'claimInformer'; id: string }
  | { type: 'select'; id: string; target: Team; slot: number; value: number | null }
  | { type: 'confirm'; id: string; target: Team }
  | { type: 'reveal'; id: string }
  | { type: 'mark'; id: string; target: Team; field: 'own' | 'rival'; value: Outcome }
  | { type: 'next'; id: string }
  | { type: 'finish'; id: string }
  | { type: 'guessTopics'; id: string; topics: readonly string[] }
  | { type: 'rematch'; id: string }
  | { type: 'toLobby'; id: string }
  /** Odkłada trwającą partię i wraca z wszystkimi do pokoju. */
  | { type: 'pauseGame'; id: string }
  | { type: 'continueGame'; id: string }
  /** Porzuca odłożoną partię. */
  | { type: 'resetGame'; id: string }
  /** Gracz daje znać, że jest, choć nie wykonał ruchu, na przykład pisząc na czacie. */
  | { type: 'active'; id: string }
  | { type: 'timeout' };

/** Wszystko, co pochodzi spoza gry: zegar, losowość i lista haseł. */
export interface Context {
  readonly now: number;
  readonly random: () => number;
  readonly words: readonly Word[];
}

export type ErrorCode =
  | 'not_allowed'
  | 'wrong_phase'
  | 'unknown_player'
  | 'room_full'
  | 'name_invalid'
  | 'name_taken'
  | 'team_full'
  | 'teams_not_ready'
  | 'timer_invalid'
  | 'rules_invalid'
  | 'selection_invalid'
  | 'selection_incomplete'
  | 'clue_missing'
  | 'clue_too_long'
  | 'clue_is_topic'
  | 'clue_is_number'
  | 'clue_repeated'
  | 'topics_invalid'
  | 'not_revealed'
  | 'not_enough_words';

export type Reduced =
  { readonly ok: true; readonly state: State } | { readonly ok: false; readonly error: ErrorCode };
