import type { ErrorCode, Mode, Pack, Rules, Team, TeamNames } from '@przeciek/engine';
import type { Mode as LookMode, Style } from './ui/look';

/** Wszystkie teksty gry w jednym miejscu, żeby łatwo je poprawiać i kiedyś przetłumaczyć. */

/** Nazwa drużyny w formach, których potrzebują zdania. Nazw wymyślonych przez graczy nie odmieniamy. */
export interface TeamName {
  /** Sama nazwa: „Poranna”. */
  readonly name: string;
  /** Czyj: układ „Porannej” albo układ „drużyny Nocne Marki”. */
  readonly of: string;
  /** W środku zdania: wygrywa „Redakcja Poranna” albo „drużyna Nocne Marki”. */
  readonly full: string;
  /** Na początku zdania: „Poranna” albo „Drużyna Nocne Marki” odgadła swój układ. */
  readonly subject: string;
}

const custom = (name: string): TeamName => ({
  name,
  of: `drużyny ${name}`,
  full: `drużyna ${name}`,
  subject: `Drużyna ${name}`,
});

export const teamNamesOf = ({ morning, evening }: TeamNames): Readonly<Record<Team, TeamName>> => ({
  morning: morning
    ? custom(morning)
    : { name: 'Poranna', of: 'Porannej', full: 'Redakcja Poranna', subject: 'Poranna' },
  evening: evening
    ? custom(evening)
    : { name: 'Wieczorna', of: 'Wieczornej', full: 'Redakcja Wieczorna', subject: 'Wieczorna' },
});

/** Układ, który nie łamie się w połowie na dwa wiersze. */
export const codeText = (code: readonly (number | null)[]) => code.join('-\u2060');

export const text = {
  title: 'Przeciek',
  lead: 'Podpowiedz swoim tak, żeby rywale nie zrozumieli.',
  startNote: 'Dwie redakcje, od czterech do ośmiu osób.',
  newGame: 'Gra na jednym urządzeniu',
  newRoom: 'Gra na kilku urządzeniach',
  resume: 'Wróć do partii',
  resumeNote: (round: number) => `Zapisana partia, runda ${round}`,
  newHere: 'Grasz pierwszy raz?',
  howTo: 'Zasady w skrócie',
  details: 'Szczegóły',
  close: 'Zamknij',
  install: 'Zainstaluj na tym urządzeniu',
  back: 'Wróć',

  look: {
    title: 'Wygląd',
    change: 'Zmień wygląd',
    note: 'Każdy wybiera dla swojego ekranu i może go zmienić w każdej chwili.',
    styles: { skupienie: 'Skupienie', stol: 'Stół' } satisfies Record<Style, string>,
    styleNotes: {
      skupienie: 'Jeden duży trop i cztery kolory',
      stol: 'Karty na stole i w ręce',
    } satisfies Record<Style, string>,
    mode: (name: string) => `Kolory: ${name}`,
    modes: { system: 'Jak w systemie', light: 'Jasne', dark: 'Ciemne' } satisfies Record<
      LookMode,
      string
    >,
  },

  board: {
    clues: 'Tropy',
    numbers: 'Numery',
    unknown: 'Temat nieznany',
    clue: (slot: number, clue: string | null, n: number | null) =>
      `Weź trop ${slot}${clue ? `, ${clue}` : ''}, ${n === null ? 'bez numeru' : `numer ${n}`}`,
  },

  scoreLine: (name: string, leaks: string, slips: string) =>
    `${name}: przecieki ${leaks}, wpadki ${slips}`,
  ofLimit: (value: number, limit: number) => `${value} z ${limit}`,

  settingsTitle: 'Ustawienia gry',
  teamNames: 'Nazwy drużyn',
  teamNamesNote: 'Wymyślcie własne albo zostawcie puste pola.',
  teamNameField: { morning: 'Pierwsza drużyna', evening: 'Druga drużyna' },
  renameTeam: 'Zmień nazwę',
  newTeamName: 'Nazwa Waszej drużyny',
  saveTeamName: 'Zapisz',
  sameTeamNames: 'Drużyny muszą mieć różne nazwy.',
  packs: 'Paczki haseł',
  packsNote: 'Możecie wybrać kilka naraz. Zmiana w trakcie partii działa od następnej.',
  packNames: {
    klasyczna: 'Klasyczna',
    nowe: 'Nowe wątki',
    polska: 'Polska',
    postacie: 'Postacie i miejsca',
    'dwa-slowa': 'Dwa słowa',
    trudne: 'Dla zaawansowanych',
  } satisfies Record<Pack, string>,
  packExamples: {
    klasyczna: 'Zwykłe rzeczowniki, na przykład zegar, bocian, teatr',
    nowe: 'Hasła o wielu twarzach, na przykład pilot, remont, pech',
    polska: 'Na przykład maluch, Krupówki, paragon grozy',
    postacie: 'Na przykład Kleopatra, Yeti, Las Vegas',
    'dwa-slowa': 'Na przykład czarna owca, nocna zmiana',
    trudne: 'Same pojęcia, na przykład ironia, przypadek, wstyd',
  } satisfies Record<Pack, string>,
  packsCount: (words: number, games: number) =>
    `Wybrane hasła: ${words}. Partie bez powtórek: około ${games}.`,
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
  saveSettings: 'Zapisz i graj dalej',

  covered: 'Zasłonięte',
  hold: 'Przytrzymaj, żeby zobaczyć',
  holding: 'Puść, żeby zasłonić',
  handOver: 'Zasłoń i przekaż dalej',
  toTable: 'Wróć do stołu',

  topicsTitle: (t: TeamName) => `Podchodzi ${t.full}`,
  topicsLead: 'Razem albo po jednej osobie. Zapamiętajcie lub zapiszcie swoje cztery tematy.',
  codeTitle: (t: TeamName) => `Podchodzi informator ${t.of}`,
  codeLead: 'Tylko jedna osoba, w każdej rundzie inna. Podaj po jednym tropie w tej kolejności.',
  codeLeadNumbers:
    'Tylko jedna osoba, w każdej rundzie inna. To numery Waszych tematów. Podaj po jednym tropie w tej kolejności.',

  round: (n: number) => `Runda ${n}`,
  minutes: (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
  tableTitle: (t: TeamName) => `Tropy ${t.of}`,
  tableAlone: (t: TeamName) =>
    `Informator ${t.of} mówi na głos trzy tropy, a jego redakcja odgaduje układ. Rywale typują od drugiej rundy, gdy znają już wcześniejsze tropy.`,
  tableBoth: (t: TeamName) =>
    `Informator ${t.of} mówi na głos trzy tropy. Układ odgadują obie redakcje: najpierw rywale, potem swoi.`,
  turnEnd: {
    marks:
      'Gdy obie redakcje skończą zgadywać, informator mówi prawdziwy układ. Zaznaczcie, co się stało.',
    none: 'Gdy obie redakcje skończą zgadywać, informator mówi prawdziwy układ. Punkty liczycie sami.',
  },
  tableReady: 'Typy są zatwierdzone. Możecie razem odsłonić układ.',
  peekTopics: 'Tematy',
  peekCode: 'Układ',
  leaks: 'Przecieki',
  slips: 'Wpadki',
  history: 'Poprzednie układy',
  openGuesses: 'Wpiszcie typy',
  reveal: 'Odsłoń układ',

  guessTitle: (t: TeamName) => `Typuje ${t.full}`,
  guessCover: (t: TeamName) =>
    `Weźcie urządzenie tak, żeby rywale nie widzieli ekranu. Odgadujecie układ ${t.of}.`,
  startGuess: 'Zaczynamy typować',
  guessOwn: 'Dopasujcie numer swojego tematu do każdego tropu. Informator nie podpowiada.',
  guessRival: 'Dopasujcie numer tematu rywali do każdego tropu.',
  confirmGuess: 'Zatwierdź i zasłoń',
  clue: (n: number) => `Trop ${n}`,

  resultTitle: 'Układ odsłonięty',
  resultLead: 'Punkty policzone z typów. Jeśli coś się nie zgadza, możecie to poprawić.',
  codeOf: (t: TeamName) => `Układ ${t.of}`,
  guessed: (code: string) => `typ ${code}`,
  slip: (t: TeamName) => `Wpadka ${t.of}`,
  slipNote: 'Własna redakcja nie odgadła',
  leak: (t: TeamName) => `Przeciek dla ${t.of}`,
  leakNote: 'Rywale odgadli układ',
  nextTurn: (t: TeamName) => `Teraz tura ${t.of}`,
  nextRound: 'Następna runda',
  toTiebreak: 'Remis. Przejdź do dogrywki',
  endGame: 'Zakończ grę',

  tiebreakTitle: (t: TeamName) => `Dogrywka: ${t.full}`,
  tiebreakLead: 'Wpiszcie cztery tematy rywali. Kolejność i polskie znaki nie mają znaczenia.',
  topic: (n: number) => `Temat ${n}`,
  submit: 'Zatwierdź',

  won: (t: TeamName) => `Wygrywa ${t.full}`,
  draw: 'Remis',
  over: 'Koniec gry',
  afterRounds: (n: number) => (n === 1 ? 'Po 1 rundzie' : `Po ${n} rundach`),
  secretTopics: 'Tajne tematy',
  rate: {
    title: 'Oceńcie hasła',
    lead: 'Zaznaczcie te, które dobrze się podpowiadało, i te, które były nudne albo za trudne. Reszta może zostać pusta. Zapisujemy same liczby głosów.',
    good: 'Fajne',
    bad: 'Słabe',
    send: 'Wyślij oceny',
    thanks: 'Dziękujemy, oceny zapisane.',
    failed: 'Nie udało się wysłać ocen. Spróbujcie, gdy wróci internet.',
  },
  rematch: 'Zagraj rewanż',
  toStart: 'Wróć na start',

  quit: 'Wyjdź',
  quitAsk: 'Wyjść? Partia zostanie zapisana do czasu rozpoczęcia nowej.',
  stay: 'Gramy dalej',

  room: {
    title: 'Gra na kilku urządzeniach',
    lead: 'Załóż pokój i wyślij pozostałym zaproszenie. Możecie siedzieć razem albo grać przez internet.',
    invited: 'Zaproszenie zawiera już kod pokoju. Wpisz tylko imię.',
    name: 'Twoje imię',
    create: 'Załóż pokój',
    or: 'Masz już kod? Wpisz go tutaj.',
    code: 'Kod pokoju',
    join: 'Dołącz',
    wrongCode: 'Kod ma 6 znaków, na przykład CDF347. Sprawdź, czy nie brakuje żadnego.',
    toSeat: 'Wróć na swoje miejsce',
    orAsNew: 'Albo dołącz jako ktoś nowy:',
    comeBack: (code: string) => `Wróć do pokoju ${code}`,

    connecting: 'Łączymy z pokojem',
    lost: 'Brak połączenia. Próbujemy ponownie.',

    lobby: 'Pokój',
    lobbyLead: 'Pozostali dołączą z zaproszenia albo po wpisaniu tego kodu.',
    invite: 'Wyślij zaproszenie',
    copied: 'Link skopiowany',
    you: 'Ty',
    host: 'gospodarz',
    away: 'bez połączenia',
    switchTeam: 'Przejdź tutaj',
    done: 'Gotowe',
    remove: (name: string) => `Zwolnij miejsce: ${name}`,
    mode: 'Tryb gry',
    modeNames: { live: 'Na żywo', online: 'Przez internet' } satisfies Record<Mode, string>,
    modeNotes: {
      live: 'Siedzicie razem. Tropy mówicie na głos i zapisujecie na kartkach. Wystarczy jeden telefon na redakcję.',
      online:
        'Tropy piszecie w aplikacji, a dziennik zapisuje je razem z typami, układami i punktami. Redakcja naradza się na czacie, ale możecie też siedzieć razem.',
    } satisfies Record<Mode, string>,
    timer: 'Czas na ruch',
    timerNote: {
      live: 'Zegar tylko przypomina, a turę i tak kończycie sami.',
      online: 'Tyle ma informator na tropy, a potem redakcje na typ. Po czasie gra idzie dalej.',
    } satisfies Record<Mode, string>,
    noTimer: 'Bez limitu',
    notReady: (min: number) =>
      min === 1
        ? 'W każdej redakcji musi być przynajmniej jedna osoba.'
        : `W każdej redakcji muszą być przynajmniej ${min} osoby.`,
    waitForStart: (host: string) => `Grę zacznie ${host}.`,
    leave: 'Wyjdź z pokoju',
    leaveLobbyAsk: 'Wyjść? Twoje miejsce się zwolni.',
    leaveGameAsk: 'Wyjść? Miejsce poczeka, więc możesz wrócić do tej partii.',

    topics: (t: TeamName) => `Tematy ${t.of}`,
    topicsLead: 'Zapiszcie je tak, żeby rywale nie widzieli ekranu.',
    toGame: 'Przejdź do gry',
    ourTopics: 'Nasze tematy',

    ownTurn: 'Wasza tura',
    turnOf: (t: TeamName) => `Tura ${t.of}`,
    needInformer: 'Kto teraz podpowiada? W każdej rundzie powinien to być ktoś inny.',
    claim: 'Ja podpowiadam',
    informs: 'podpowiada',
    informerIs: (name: string) =>
      `Podpowiada ${name}. Zapiszcie trzy tropy i ustalcie, których tematów dotyczą.`,
    takeOver: 'Podpowiadaj za tę osobę, z nowym układem',
    rivalsTurn: 'Zapiszcie tropy rywali i spróbujcie odgadnąć ich układ.',
    rivalsTurnListen: 'Zapiszcie tropy rywali. Od drugiej rundy spróbujecie odgadnąć ich układ.',
    confirm: 'Zatwierdź typ',
    informerMarks:
      'Gdy obie redakcje skończą zgadywać, wynik zaznaczy informator na swoim telefonie.',
    informerEnds:
      'Gdy obie redakcje skończą zgadywać, turę zakończy informator na swoim telefonie.',
    waitForRivals: 'Typ zatwierdzony. Czekamy na drugą redakcję.',
    revealAnyway: 'Odsłoń bez czekania na typy',

    waitForTiebreak: 'Odpowiedź wysłana. Czekamy na rywali.',
    toLobby: 'Wróć do pokoju',
    waitForRematch: (host: string) => `Rewanż może zacząć ${host}.`,

    rules: (
      mode: Mode,
      { scoring, leaks, slips, rivalsFrom, packs }: Rules,
      timerSec: number | null,
    ) => {
      const points =
        scoring === 'none'
          ? 'bez punktów'
          : `punkty ${scoring === 'marks' ? 'ręcznie' : 'automatycznie'}, przecieki do wygranej: ${leaks}, wpadki do przegranej: ${slips}`;
      const time =
        timerSec === null ? 'bez limitu czasu' : `czas na ruch ${text.minutes(timerSec)}`;
      return `Gra ${mode === 'live' ? 'na żywo' : 'przez internet'}: ${points}, rywale zgadują od rundy ${rivalsFrom}, ${time}. Hasła: ${packs.map((p) => text.packNames[p]).join(', ')}.`;
    },

    problems: {
      offline: 'Serwer nie odpowiada. Sprawdź internet i spróbuj jeszcze raz.',
      roomNotFound: 'Nie ma pokoju o tym kodzie. Mógł też wygasnąć po dobie bez gry.',
      roomExpired: 'Pokój wygasł po dobie bez gry. Załóż nowy.',
      room_full: 'W tym pokoju jest już osiem osób.',
      wrong_phase: 'W tym pokoju trwa partia. Dołączysz, gdy wrócą do pokoju.',
      name_taken: 'Ktoś w tym pokoju ma już takie imię. Wpisz inne.',
      name_invalid: 'Imię może mieć od 1 do 20 znaków.',
      unknown_token: 'Twoje miejsce w tym pokoju już się zwolniło. Dołącz jeszcze raz.',
      tooManyConnections: 'Z tym pokojem łączy się za dużo urządzeń.',
    } as Partial<Record<string, string>>,
    otherProblem: 'Nie udało się wejść do pokoju. Spróbuj jeszcze raz.',
  },

  notebook: {
    title: 'Dziennik',
    ours: 'Nasze tropy',
    theirs: 'Tropy rywali',
    clue: 'Trop',
    picked: 'Nasz typ',
    real: 'Prawdziwy',
    ourLeak: '+ nasz przeciek',
    theirLeak: '+ przeciek rywali',
    ourSlip: '− nasza wpadka',
    theirSlip: '− wpadka rywali',
    none: '–',
    unknown: '?',
    emptyOurs: 'Tropy pojawią się tu, gdy informatorzy obu redakcji je wyślą.',
    emptyTheirs: 'Tropy rywali pojawią się tu, gdy zaczniecie odgadywać ich układ.',
  },

  online: {
    timeLeft: 'Pozostały czas',

    youWrite: 'Teraz podpowiadasz',
    youWriteLead: 'Napisz po jednym tropie do każdego numeru. Zobaczą je też rywale.',
    clueFor: (n: number) => `Trop do numeru ${n}`,
    sendClues: 'Wyślij tropy',
    clueProblems: {
      clue_missing: 'Wpisz wszystkie trzy tropy.',
      clue_too_long: 'Trop może mieć najwyżej 40 znaków.',
      clue_is_topic: 'Tropem nie może być żaden z Waszych tematów.',
      clue_is_number: 'Tropem nie może być sama liczba.',
      clue_repeated: 'Każdego tropu można użyć tylko raz w całej partii.',
    } as Partial<Record<ErrorCode, string>>,
    writes: (name: string) => `${name} pisze tropy`,
    whileWriting: 'Czat już działa. Informator go czyta, ale nie może nic napisać.',
    cluesSent: 'Tropy wysłane',
    waitForRivalClues: 'Czekamy, aż informator rywali wyśle swoje.',

    teamGuesses: 'Redakcja odgaduje Twój układ',
    teamGuessesLead: 'Czytasz czat, ale napiszesz dopiero po odsłonięciu układu.',
    guessOwn: 'Odgadnijcie swój układ',
    guessOwnLead: 'Stuknij numer, do którego pasuje trop.',
    intercept: (t: TeamName) => `Przechwyćcie układ ${t.of}`,
    interceptLead: 'Stuknij numer, pod którym są podobne tropy.',
    onlyRead: (from: number) =>
      from === 2
        ? 'Zapamiętajcie te tropy. Od drugiej rundy spróbujecie przechwycić układ rywali.'
        : 'Zapamiętajcie te tropy.',
    waitForGuess: 'Typ zatwierdzony. Czekamy na drugą redakcję.',
    noClue: 'brak tropu',

    revealed: (t: TeamName, code: string) => `Układ ${t.of}: ${code}`,
    ownOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
      hit
        ? `${t.subject} odgadła swój układ`
        : `Wpadka ${t.of}, ${guess ? `typ ${guess}` : 'brak typu'}`,
    rivalOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
      hit
        ? `Przeciek dla ${t.of}, trafiony typ`
        : `${t.subject} nie przechwyciła układu, ${guess ? `typ ${guess}` : 'brak typu'}`,
    next: 'Dalej',
    nextBy: (host: string) => `Dalej przejdzie ${host} albo zegar.`,

    archive: (t: TeamName) => `Archiwum ${t.of}`,
    ownArchive: 'Wasze tematy i tropy',
    rivalArchive: 'Tropy rywali',
    noClues: 'bez tropów',

    chat: 'Czat redakcji',
    messages: 'Wiadomości',
    toChat: (last: string) => `Przejdź do czatu. ${last}`,
    chatEmpty: 'Rywale nie widzą tego, co tu napiszecie.',
    chatMuted: 'Napiszesz, gdy Twój układ zostanie odsłonięty.',
    write: 'Napisz do redakcji',
    send: 'Wyślij',
  },
} as const;

export interface GuideEntry {
  readonly title: string;
  readonly body: string;
}

/** Nazwy przycisków pochodzą z polskich stron pomocy Apple, Google i Microsoftu. */
export const installing: readonly GuideEntry[] = [
  {
    title: 'Co to daje',
    body: 'Przeciek dostaje własną ikonę i otwiera się w osobnym oknie. Gra na jednym urządzeniu działa wtedy także bez internetu.',
  },
  {
    title: 'iPhone i iPad',
    body: 'Otwórz grę w Safari. Wybierz „Udostępnij”, potem „Do ekranu głównego”, włącz „Otwórz jako aplikację www” i stuknij „Dodaj”. Link z zaproszeniem otworzy się w Safari, więc w aplikacji wpisz kod pokoju.',
  },
  {
    title: 'Android',
    body: 'W Chrome otwórz menu z trzema kropkami, wybierz „Zainstaluj i utwórz skrót”, a potem „Zainstaluj”.',
  },
  {
    title: 'Windows, Chrome',
    body: 'Otwórz menu z trzema kropkami, a w nim „Przesyłaj, zapisuj i udostępniaj”. Wybierz „Zainstaluj stronę jako aplikację”.',
  },
  {
    title: 'Windows, Edge',
    body: 'Otwórz menu z trzema kropkami, a w nim „Więcej narzędzi” i „Aplikacje”. Wybierz „Zainstaluj tę witrynę jako aplikację”.',
  },
];

/** Zasady dla kogoś, kto gra pierwszy raz. */
export const shortRules: readonly string[] = [
  'Wasza redakcja ma cztery tajne tematy, na przykład: 1 zima, 2 szkoła, 3 morze, 4 zegar.',
  'W każdej rundzie jedna osoba zostaje informatorem i losuje układ, czyli trzy numery, na przykład 4-2-1.',
  'Informator podaje do nich po jednym tropie, w tej samej kolejności: „budzik”, „tablica”, „śnieg”.',
  'Znacie swoje tematy, więc odgadujecie układ. Pomyłka to wpadka.',
  'Rywale znają te same tropy, ale nie tematy. Od drugiej rundy też zgadują, a gdy trafią, mają przeciek.',
  'Dwa przecieki wygrywają, dwie wpadki przegrywają. Trop ma być jasny dla swoich i mglisty dla rywali.',
];

export const rules: readonly GuideEntry[] = [
  {
    title: 'Na żywo',
    body: 'Zaczyna jedna redakcja. Jej informator mówi tropy na głos i wszyscy je zapisują. Gdy układ jest już znany, to samo robi druga.',
  },
  {
    title: 'Przez internet',
    body: 'Informatorzy obu redakcji piszą tropy jednocześnie, a potem wszyscy odgadują najpierw układ jednej redakcji, a po nim drugiej. Redakcja naradza się na czacie, którego rywale nie widzą. Dziennik zapisuje wszystkie tropy, typy i układy, a przy rundzie stawia plus za przeciek i minus za wpadkę.',
  },
  {
    title: 'Tropy',
    body: 'Trop dotyczy znaczenia tematu, nie jego liter ani brzmienia. Liczy się każde znaczenie, więc do „zamka” pasuje i księżniczka, i kurtka. Trop nie może zawierać słowa z tematu. Nie używajcie dwa razy tego samego. Tematy nie zmieniają się do końca gry, więc każdy trop zostaje rywalom w pamięci.',
  },
  {
    title: 'Koniec',
    body: 'Wynik sprawdza się po turach obu redakcji, żeby miały równe szanse. Po ośmiu rundach albo gdy obie redakcje kończą naraz, liczą się punkty: przeciek +1, wpadka −1. Przy remisie zgadujecie tematy rywali.',
  },
  {
    title: 'Ustawienia',
    body: 'Przed grą możecie wybrać paczki haseł i zmienić liczbę przecieków i wpadek do końca, limit czasu i to, czy rywale zgadują już w pierwszej rundzie.',
  },
];
