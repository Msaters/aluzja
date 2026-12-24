import type { Team } from '@przeciek/engine';

/** Wszystkie teksty gry w jednym miejscu, żeby łatwo je poprawiać i kiedyś przetłumaczyć. */
export const teamName: Record<Team, string> = { morning: 'Poranna', evening: 'Wieczorna' };
export const teamGenitive: Record<Team, string> = { morning: 'Porannej', evening: 'Wieczornej' };

export const text = {
  title: 'Przeciek',
  lead: 'Podpowiedz swoim tak, żeby rywale nie zrozumieli.',
  startNote: 'Dwie redakcje, jedno urządzenie, kartki i długopisy.',
  newGame: 'Nowa gra',
  resume: 'Wróć do partii',
  resumeNote: (round: number) => `Zapisana partia, runda ${round}`,
  howTo: 'Jak grać?',
  back: 'Wróć',

  settingsTitle: 'Ustawienia gry',
  scoring: 'Liczenie punktów',
  scoringNames: { marks: 'Ręcznie', guesses: 'Automatycznie', none: 'Bez punktów' },
  scoringNotes: {
    marks: 'Ustalacie wynik w rozmowie, a potem zaznaczacie tylko przeciek albo wpadkę.',
    guesses: 'Każda redakcja po kryjomu wpisuje swój typ, a aplikacja przyznaje punkty.',
    none: 'Aplikacja tylko losuje i pilnuje kolejki. Punkty liczycie sami i sami kończycie grę.',
  },
  limit: { leaks: 'Przecieki do wygranej', slips: 'Wpadki do przegranej' },
  limitNote: {
    leaks: 'Redakcja dostaje przeciek, gdy odgadnie układ rywali.',
    slips: 'Redakcja dostaje wpadkę, gdy nie odgadnie własnego układu.',
  },
  rivalsFrom: 'Rywale zgadują od rundy',
  rivalsFromNote: 'W pierwszej nie znają jeszcze tropów, więc mogą tylko strzelać.',
  informerSees: 'Informator widzi',
  informerSeesNote: 'Przy samych numerach musi pamiętać, jaki temat kryje się pod każdym z nich.',
  numbersOnly: 'Same numery',
  numbersAndTopics: 'Numery i tematy',
  startGame: 'Zaczynamy',

  covered: 'Zasłonięte',
  hold: 'Przytrzymaj, żeby zobaczyć',
  holding: 'Puść, żeby zasłonić',
  handOver: 'Zasłoń i przekaż dalej',
  toTable: 'Wróć do stołu',

  topicsTitle: (t: Team) => `Podchodzi Redakcja ${teamName[t]}`,
  topicsLead: 'Razem albo po jednej osobie. Zapamiętajcie lub zapiszcie swoje cztery tematy.',
  codeTitle: (t: Team) => `Podchodzi informator ${teamGenitive[t]}`,
  codeLead: 'Tylko jedna osoba, w każdej rundzie inna. Podaj po jednym tropie w tej kolejności.',
  codeLeadNumbers:
    'Tylko jedna osoba, w każdej rundzie inna. To numery Waszych tematów. Podaj po jednym tropie w tej kolejności.',

  round: (n: number) => `Runda ${n}`,
  tableTitle: (t: Team) => `Tropy ${teamGenitive[t]}`,
  tableAlone: (t: Team) =>
    `Informator ${teamGenitive[t]} mówi na głos trzy tropy, a jego redakcja odgaduje układ. Rywale typują od drugiej rundy, gdy znają już wcześniejsze tropy.`,
  tableBoth: (t: Team) =>
    `Informator ${teamGenitive[t]} mówi na głos trzy tropy. Układ odgadują obie redakcje: najpierw rywale, potem swoi.`,
  tableReady: 'Typy są zatwierdzone. Możecie razem odsłonić układ.',
  peekTopics: 'Tematy',
  peekCode: 'Układ',
  leaks: 'Przecieki',
  slips: 'Wpadki',
  history: 'Poprzednie układy',
  openGuesses: 'Wpiszcie typy',
  reveal: 'Odsłoń układ',

  guessTitle: (t: Team) => `Typuje Redakcja ${teamName[t]}`,
  guessCover: (t: Team) =>
    `Weźcie urządzenie tak, żeby rywale nie widzieli ekranu. Odgadujecie układ ${teamGenitive[t]}.`,
  startGuess: 'Zaczynamy typować',
  guessOwn: 'Dopasujcie numer swojego tematu do każdego tropu. Informator nie podpowiada.',
  guessRival: 'Dopasujcie numer tematu rywali do każdego tropu.',
  confirmGuess: 'Zatwierdź i zasłoń',
  clue: (n: number) => `Trop ${n}`,

  resultTitle: 'Układ odsłonięty',
  resultLead: {
    guesses: 'Punkty policzone z typów. Jeśli coś się nie zgadza, możecie to poprawić.',
    marks: 'Zaznaczcie, co się wydarzyło.',
    none: 'Punkty liczycie sami.',
  },
  codeOf: (t: Team) => `Układ ${teamGenitive[t]}`,
  guessed: (code: string) => `typ ${code}`,
  slip: (t: Team) => `Wpadka ${teamGenitive[t]}`,
  slipNote: 'Własna redakcja nie odgadła',
  leak: (t: Team) => `Przeciek dla ${teamGenitive[t]}`,
  leakNote: 'Rywale odgadli układ',
  nextTurn: (t: Team) => `Teraz tura ${teamGenitive[t]}`,
  nextRound: 'Następna runda',
  toTiebreak: 'Remis. Przejdź do dogrywki',
  endGame: 'Zakończ grę',

  tiebreakTitle: (t: Team) => `Dogrywka: Redakcja ${teamName[t]}`,
  tiebreakLead: 'Wpiszcie cztery tematy rywali. Kolejność i polskie znaki nie mają znaczenia.',
  topic: (n: number) => `Temat ${n}`,
  submit: 'Zatwierdź',

  won: (t: Team) => `Wygrywa Redakcja ${teamName[t]}`,
  draw: 'Remis',
  over: 'Koniec gry',
  afterRounds: (n: number) => (n === 1 ? 'Po 1 rundzie' : `Po ${n} rundach`),
  secretTopics: 'Tajne tematy',
  rematch: 'Zagraj rewanż',
  toStart: 'Wróć na start',

  quit: 'Przerwij partię',
  quitAsk: 'Przerwać? Partia zostanie zapisana do czasu rozpoczęcia nowej.',
  quitYes: 'Przerwij',
  quitNo: 'Gramy dalej',
} as const;

export const rules: readonly { title: string; body: string }[] = [
  {
    title: 'Cel',
    body: 'Dwa przecieki wygrywają, a dwie wpadki przegrywają. Obie liczby możecie zmienić w ustawieniach.',
  },
  {
    title: 'Tematy',
    body: 'Każda redakcja ma cztery tajne tematy z numerami od 1 do 4. Nie zmieniają się do końca gry.',
  },
  {
    title: 'Runda',
    body: 'Zaczyna Poranna. Jej informator losuje układ, na przykład 4-2-1, i mówi na głos trzy tropy: do tematu 4, potem 2 i 1. Wszyscy je zapisują. Po odsłonięciu układu to samo robi Wieczorna.',
  },
  {
    title: 'Typowanie',
    body: 'Układ odgadują obie redakcje. Rywale dołączają od drugiej rundy, bo wtedy znają już wcześniejsze tropy. W ustawieniach możecie pozwolić im strzelać już w pierwszej.',
  },
  {
    title: 'Wynik',
    body: 'Błąd własnej redakcji to wpadka. Trafienie rywali to dla nich przeciek.',
  },
  {
    title: 'Tropy',
    body: 'Trop dotyczy znaczenia tematu, nie jego liter ani brzmienia. Nie używajcie dwa razy tego samego.',
  },
  {
    title: 'Koniec',
    body: 'Wynik sprawdza się po turach obu redakcji, żeby miały równe szanse. Po ośmiu rundach albo gdy obie redakcje kończą naraz, liczą się punkty: przeciek +1, wpadka −1. Przy remisie zgadujecie tematy rywali.',
  },
];
