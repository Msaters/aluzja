import type { Mode, Outcome, Rules, Team, TeamNames } from '@przeciek/engine';
import { type GuideEntry, type TeamName, text } from './text';
import type { IconName } from './ui/Icon';

const custom = (name: string): TeamName => ({
  name,
  of: `drużyny ${name}`,
  full: `drużyna ${name}`,
  subject: `Drużyna ${name}`,
});

/** Domyślna nazwa zawiera już słowo „drużyna”. */
const byLetter = (letter: string): TeamName => ({
  name: `Drużyna ${letter}`,
  of: `drużyny ${letter}`,
  full: `drużyna ${letter}`,
  subject: `Drużyna ${letter}`,
});

export const teamNamesOf = ({ morning, evening }: TeamNames): Readonly<Record<Team, TeamName>> => ({
  morning: morning ? custom(morning) : byLetter('A'),
  evening: evening ? custom(evening) : byLetter('B'),
});

/** Znaki drużyn różnią się kształtem, nie tylko kolorem. */
export const CRESTS: Readonly<Record<Team, IconName>> = { morning: 'circle', evening: 'square' };
/** Znak trafienia. Pomyłkę oznacza `cross`. */
export const HIT: IconName = 'check';

/** Zdania o przebiegu gry: rolach, punktach i zasadach. Pozostałe teksty są w `text`. */
export const words = {
  leaks: 'Trafienia',
  slips: 'Pomyłki',
  scoreLine: (team: string, leaks: string, slips: string) =>
    `${team}: trafienia ${leaks}, pomyłki ${slips}`,
  scoringNotes: {
    marks: 'Ustalacie wynik w rozmowie, a potem zaznaczacie tylko trafienie albo pomyłkę.',
    guesses: 'Każda drużyna po kryjomu wpisuje swój typ, a aplikacja przyznaje punkty.',
    none: 'Aplikacja tylko losuje i pilnuje kolejki. Punkty liczycie sami i sami kończycie grę.',
  },
  limit: {
    leaks: 'Trafienia do wygranej',
    slips: 'Pomyłki do przegranej',
  },
  limitNote: {
    leaks: 'Drużyna dostaje trafienie, gdy odgadnie układ rywali.',
    slips: 'Drużyna dostaje pomyłkę, gdy nie odgadnie własnego układu.',
  },
  informerSees: 'Podpowiadający widzi',

  codeTitle: (t: TeamName) => `Podchodzi podpowiadający ${t.of}`,
  tableAlone: (t: TeamName) =>
    `Podpowiadający ${t.of} mówi na głos trzy skojarzenia, a jego drużyna odgaduje układ. Rywale typują od drugiej rundy, gdy znają już wcześniejsze skojarzenia.`,
  tableBoth: (t: TeamName) =>
    `Podpowiadający ${t.of} mówi na głos trzy skojarzenia. Układ odgadują obie drużyny: najpierw rywale, potem swoi.`,
  turnEnd: {
    marks:
      'Gdy obie drużyny skończą zgadywać, podpowiadający mówi prawdziwy układ. Zaznaczcie, co się stało.',
    none: 'Gdy obie drużyny skończą zgadywać, podpowiadający mówi prawdziwy układ. Punkty liczycie sami.',
  },
  guessOwn: 'Dopasujcie numer swojego hasła do każdego skojarzenia. Podpowiadający nie podpowiada.',
  slip: (t: TeamName) => `Pomyłka ${t.of}`,
  slipNote: 'Własna drużyna nie odgadła',
  leak: (t: TeamName) => `Trafienie dla ${t.of}`,

  modeNotes: {
    live: 'Siedzicie razem. Skojarzenia mówicie na głos i zapisujecie na kartkach. Wystarczy jedno urządzenie albo po telefonie na drużynę.',
    online:
      'Skojarzenia piszecie w aplikacji, a dziennik zapisuje je razem z typami, układami i punktami. Drużyna naradza się na czacie, ale możecie też siedzieć razem.',
  } satisfies Record<Mode, string>,
  timerNote: {
    live: 'Zegar tylko przypomina, a turę i tak kończycie sami.',
    online:
      'Tyle ma podpowiadający na skojarzenia, a potem drużyny na typ. Po czasie gra idzie dalej.',
  } satisfies Record<Mode, string>,
  notReady: (min: number) =>
    min === 1
      ? 'W każdej drużynie musi być przynajmniej jeden telefon.'
      : `W każdej drużynie muszą być przynajmniej ${min} osoby.`,
  informerMarks:
    'Gdy obie drużyny skończą zgadywać, wynik zaznaczy podpowiadający na swoim telefonie.',
  informerEnds:
    'Gdy obie drużyny skończą zgadywać, turę zakończy podpowiadający na swoim telefonie.',
  waitForGuess: 'Typ zatwierdzony. Czekamy na drugą drużynę.',
  gameRules: (
    mode: Mode,
    { scoring, leaks, slips, rivalsFrom, packs }: Rules,
    timerSec: number | null,
  ) => {
    const points =
      scoring === 'none'
        ? 'bez punktów'
        : `punkty ${scoring === 'marks' ? 'ręcznie' : 'automatycznie'}, trafienia do wygranej: ${leaks}, pomyłki do przegranej: ${slips}`;
    const time = timerSec === null ? 'bez limitu czasu' : `czas na ruch ${text.minutes(timerSec)}`;
    return `Gra ${mode === 'live' ? 'na żywo' : 'przez internet'}: ${points}, rywale zgadują od rundy ${rivalsFrom}, ${time}. Hasła: ${packs.map((p) => text.packNames[p]).join(', ')}.`;
  },

  notebook: {
    ourLeak: '+ nasze trafienie',
    theirLeak: '+ trafienie rywali',
    ourSlip: '− nasza pomyłka',
    theirSlip: '− pomyłka rywali',
    emptyOurs: 'Skojarzenia pojawią się tu, gdy podpowiadający obu drużyn je wyślą.',
  },

  whileWriting: 'Czat już działa. Podpowiadający go czyta, ale nie może nic napisać.',
  waitForRivalClues: 'Czekamy, aż podpowiadający rywali wyśle swoje.',
  teamGuesses: 'Drużyna odgaduje Twój układ',
  intercept: (t: TeamName) => `Odgadnijcie układ ${t.of}`,
  onlyRead: (from: number) =>
    from === 2
      ? 'Zapamiętajcie te skojarzenia. Od drugiej rundy spróbujecie odgadnąć układ rywali.'
      : 'Zapamiętajcie te skojarzenia.',
  ownOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
    hit
      ? `${t.subject} odgadła swój układ`
      : `Pomyłka ${t.of}, ${guess ? `typ\u00a0${guess}` : 'brak typu'}`,
  rivalOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
    hit
      ? `Trafienie dla ${t.of}, trafiony typ`
      : `${t.subject} nie odgadła układu, ${guess ? `typ\u00a0${guess}` : 'brak typu'}`,
  /** Jedno zdanie o tym, jak skończyło się odgadywanie układu. */
  story: (own: Outcome, rival: Outcome) => {
    if (own !== 'hit')
      return rival === 'hit'
        ? 'Rywale zrozumieli, a swoi nie.'
        : 'Swoi nie zrozumieli podpowiadającego.';
    if (!rival) return 'Swoi odgadli układ, a rywale nie typowali.';
    return rival === 'hit' ? 'Zrozumieli swoi, ale rywale też.' : 'Swoi zrozumieli, a rywale nie.';
  },
  wonStory: 'Podpowiadali jasno dla swoich i niejasno dla rywali.',
  chat: 'Czat drużyny',
  write: 'Napisz do drużyny',

  /** Zasady dla kogoś, kto gra pierwszy raz. */
  howTo: {
    topics: 'Wasza drużyna ma cztery tajne hasła. Są te same przez całą grę.',
    code: 'Jedna osoba zostaje podpowiadającym. Losuje trzy numery i do każdego podaje skojarzenie.',
    own: 'Znacie hasła, więc z samych skojarzeń odgadujecie numery. Błędny typ to pomyłka.',
    ownDone: 'Zgadza się',
    rivals:
      'Rywale słyszą to samo, ale nie znają haseł. Od drugiej rundy też zgadują. Gdy im się uda, mają trafienie.',
    rivalsDone: 'Tym razem pudło',
    win: 'Dwa trafienia wygrywają',
    lose: 'Dwie pomyłki przegrywają',
    tip: 'Mów jasno dla swoich i mgliście dla rywali.',
  },
  rules: [
    {
      title: 'Na żywo',
      body: 'Zaczyna jedna drużyna. Jej podpowiadający mówi skojarzenia na głos i wszyscy je zapisują. Gdy układ jest już znany, to samo robi druga.',
    },
    {
      title: 'Przez internet',
      body: 'Podpowiadający obu drużyn piszą skojarzenia jednocześnie, a potem wszyscy odgadują najpierw układ jednej drużyny, a po nim drugiej. Drużyna naradza się na czacie, którego rywale nie widzą. Dziennik zapisuje wszystkie skojarzenia, typy i układy, a przy rundzie stawia plus za trafienie i minus za pomyłkę.',
    },
    {
      title: 'Skojarzenia',
      body: 'Skojarzenie dotyczy znaczenia hasła, nie jego liter ani brzmienia. Liczy się każde znaczenie, więc do „zamka” pasuje i księżniczka, i kurtka. Skojarzenie nie może zawierać słowa z hasła. Nie używajcie dwa razy tego samego. Hasła nie zmieniają się do końca gry, więc każde skojarzenie zostaje rywalom w pamięci.',
    },
    {
      title: 'Koniec',
      body: 'Wynik sprawdza się po turach obu drużyn, żeby miały równe szanse. Po ośmiu rundach albo gdy obie drużyny kończą naraz, liczą się punkty: trafienie +1, pomyłka −1. Przy remisie zgadujecie hasła rywali.',
    },
    {
      title: 'Ustawienia',
      body: 'Przed grą możecie wybrać paczki haseł oraz zmienić liczbę trafień i pomyłek do końca, limit czasu i to, czy rywale zgadują już w pierwszej rundzie.',
    },
  ] as readonly GuideEntry[],
};
