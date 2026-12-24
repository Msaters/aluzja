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

  covered: 'Zasłonięte',
  hold: 'Przytrzymaj, żeby zobaczyć',
  holding: 'Puść, żeby zasłonić',
  handOver: 'Zasłoń i przekaż dalej',
  toTable: 'Wróć do stołu',

  topicsTitle: (t: Team) => `Podchodzi Redakcja ${teamName[t]}`,
  topicsLead: 'Razem albo po jednej osobie. Zapamiętajcie lub zapiszcie swoje cztery tematy.',
  codeTitle: (t: Team) => `Podchodzi informator ${teamGenitive[t]}`,
  codeLead: 'Tylko jedna osoba, w każdej rundzie inna. Podaj po jednym tropie w tej kolejności.',

  round: (n: number) => `Runda ${n}`,
  tableTitle: 'Czas na tropy',
  tableFirst:
    'Informator Porannej mówi trzy tropy, a jego redakcja odgaduje układ. Potem to samo robi Wieczorna.',
  tableLater:
    'Informator Porannej mówi trzy tropy. Najpierw układ typują rywale, potem jego redakcja. Następnie zamiana.',
  peekTopics: 'Tematy',
  peekCode: 'Układ',
  leaks: 'Przecieki',
  slips: 'Wpadki',
  history: 'Poprzednie układy',
  openGuesses: 'Zaznacz typy',
  openGuessesNote: 'Nieobowiązkowe. Gra sama policzy wtedy wynik.',
  reveal: 'Odsłoń układy',

  guessesTitle: (t: Team) => `Układ ${teamGenitive[t]}`,
  guessesLead: 'Dopasujcie numer tematu do każdego tropu.',
  guessesBy: (t: Team) => `Typuje ${teamName[t]}`,
  clue: (n: number) => `Trop ${n}`,
  guessesOther: (t: Team) => `Typy układu ${teamGenitive[t]}`,

  resultTitle: 'Układy odsłonięte',
  resultLead: 'Zaznaczcie, co się wydarzyło.',
  codeOf: (t: Team) => `Układ ${teamGenitive[t]}`,
  guessed: (code: string) => `typ ${code}`,
  slip: (t: Team) => `Wpadka ${teamGenitive[t]}`,
  slipNote: 'Własna redakcja nie odgadła',
  leak: (t: Team) => `Przeciek dla ${teamGenitive[t]}`,
  leakNote: 'Rywale odgadli układ',
  nextRound: 'Następna runda',
  toTiebreak: 'Remis. Przejdź do dogrywki',
  endGame: 'Zakończ grę',

  tiebreakTitle: (t: Team) => `Dogrywka: Redakcja ${teamName[t]}`,
  tiebreakLead: 'Wpiszcie cztery tematy rywali. Kolejność i polskie znaki nie mają znaczenia.',
  topic: (n: number) => `Temat ${n}`,
  submit: 'Zatwierdź',

  won: (t: Team) => `Wygrywa Redakcja ${teamName[t]}`,
  draw: 'Remis',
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
    body: 'Zdobądźcie dwa przecieki, zanim zrobią to rywale. Redakcja z dwiema wpadkami przegrywa.',
  },
  {
    title: 'Tematy',
    body: 'Każda redakcja ma cztery tajne tematy z numerami od 1 do 4. Nie zmieniają się do końca gry.',
  },
  {
    title: 'Runda',
    body: 'Informator dostaje układ, na przykład 4-2-1. Mówi na głos trzy tropy: do tematu 4, potem 2 i 1. Wszyscy zapisują tropy.',
  },
  {
    title: 'Typowanie',
    body: 'Redakcja odgaduje układ swojego informatora. Od drugiej rundy próbują też rywale, którzy znają tylko wcześniejsze tropy.',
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
    body: 'Po ośmiu rundach albo gdy obie redakcje kończą naraz, liczą się punkty: przeciek +1, wpadka −1. Przy remisie zgadujecie tematy rywali.',
  },
];
