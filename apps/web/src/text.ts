import type { ErrorCode, Mode, Pack } from '@przeciek/engine';
import type { Browser } from './install';
import type { Volume } from './sound/player';
import type { ChatSize, Mode as LookMode, Style } from './ui/look';

/** Wszystkie teksty gry w jednym miejscu, żeby łatwo je poprawiać i kiedyś przetłumaczyć. */

/** Nazwa drużyny w formach, których potrzebują zdania. Nazw wymyślonych przez graczy nie odmieniamy. */
export interface TeamName {
  /** Sama nazwa: „Lisy”. */
  readonly name: string;
  /** Czyj: układ „Lisów” albo układ „drużyny Nocne Marki”. */
  readonly of: string;
  /** W środku zdania: wygrywa „szajka Lisy” albo „drużyna Nocne Marki”. */
  readonly full: string;
  /** Na początku zdania: „Szajka Lisy” albo „Drużyna Nocne Marki” odgadła swój układ. */
  readonly subject: string;
}

/** Układ, który nie łamie się w połowie na dwa wiersze. */
export const codeText = (code: readonly (number | null)[]) => code.join('-\u2060');

export const text = {
  title: 'Aluzja',
  lead: 'Podpowiedz swoim tak, żeby rywale nie zrozumieli.',
  startNote: 'Dwie drużyny, od czterech do ośmiu osób.',
  newGame: 'Gra na jednym urządzeniu',
  newRoom: 'Gra na kilku urządzeniach',
  resume: 'Wróć do partii',
  resumeNote: (round: number) => `Zapisana partia, runda ${round}`,
  abandon: 'Porzuć partię',
  abandonAsk: {
    title: 'Porzucić partię?',
    note: 'Do tej partii już nie wrócicie.',
    yes: 'Porzuć',
    no: 'Zostaw',
  },
  newHere: 'Grasz pierwszy raz?',
  howTo: 'Zasady w skrócie',
  details: 'Szczegóły',
  /** Jeden przykład prowadzi przez wszystkie kroki zasad. */
  example: {
    topics: ['zima', 'szkoła', 'morze', 'zegar'],
    code: [4, 2, 1],
    clues: ['budzik', 'tablica', 'śnieg'],
    rivalGuess: [4, 3, 1],
    steps: ['Hasła', 'Układ i skojarzenia', 'Zgadują swoi', 'Zgadują rywale', 'Koniec gry'],
    topicsLabel: 'Przykładowe hasła: 1 zima, 2 szkoła, 3 morze, 4 zegar.',
    codeLabel: 'Przykład: numer 4 to „budzik”, numer 2 to „tablica”, numer 1 to „śnieg”.',
    ownLabel: 'Przykład: swoi typują 4-2-1.',
    rivalsLabel: 'Przykład: rywale typują 4-3-1.',
  },
  close: 'Zamknij',
  install: 'Zainstaluj na tym urządzeniu',
  installNow: 'Zainstaluj',
  installed: 'Gra jest już zainstalowana',
  openApp: 'Otwórz w aplikacji',
  installWait:
    'Przeglądarka pozwala na instalację dopiero po około 30 sekundach na stronie. Gdy będzie gotowa, przycisk pojawi się tutaj. Jeśli masz już ikonę Aluzji, otwórz grę z niej.',
  back: 'Wróć',

  look: {
    title: 'Wygląd',
    change: 'Zmień wygląd',
    note: 'Każdy wybiera dla swojego ekranu i może go zmienić w każdej chwili.',
    styles: { skupienie: 'Skupienie', stol: 'Stół' } satisfies Record<Style, string>,
    styleNotes: {
      skupienie: 'Jedno duże skojarzenie i cztery kolory',
      stol: 'Karty na stole i w ręce',
    } satisfies Record<Style, string>,
    mode: (name: string) => `Kolory: ${name}`,
    switchTo: (name: string) => `${name} kolory`,
    chat: 'Czat w grze przez internet',
    chatNote:
      'Mały pokazuje tylko ostatnią wiadomość. Wystarczy, gdy rozmawiacie na przykład na Discordzie.',
    chatSize: (name: string) => `Czat: ${name}`,
    chats: { full: 'Pełny', small: 'Mały' } satisfies Record<ChatSize, string>,
    modes: { system: 'Jak w systemie', light: 'Jasne', dark: 'Ciemne' } satisfies Record<
      LookMode,
      string
    >,
  },

  sound: {
    title: 'Dźwięk',
    note: 'Każdy styl brzmi inaczej. Głośność dotyczy tylko tego urządzenia.',
    volume: (name: string) => `Dźwięk: ${name}`,
    volumes: {
      off: 'Brak',
      low: 'Cicho',
      medium: 'Średnio',
      high: 'Głośno',
    } satisfies Record<Volume, string>,
    /** Nazwa karty w przeglądarce, gdy gra czeka na tę osobę. */
    yourTurn: '● Twoja kolej | Aluzja',
  },

  board: {
    clues: 'Skojarzenia',
    numbers: 'Numery',
    keys: 'Klawisze: 1–4 wybiera numer, Backspace cofa, Enter zatwierdza.',
    unknown: 'Hasło nieznane',
    clue: (slot: number, clue: string | null, n: number | null) =>
      `Weź skojarzenie ${slot}${clue ? `, ${clue}` : ''}, ${n === null ? 'bez numeru' : `numer ${n}`}`,
  },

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
  options: 'Opcje',
  optionsNote: 'Wygląd i dźwięk',
  scoring: 'Liczenie punktów',
  scoringNames: { marks: 'Ręcznie', guesses: 'Automatycznie', none: 'Bez punktów' },
  rivalsFrom: 'Rywale zgadują od rundy',
  rivalsFromNote: 'W pierwszej nie znają jeszcze skojarzeń, więc mogą tylko strzelać.',
  informerSeesNote: 'Przy samych numerach musi pamiętać, jakie hasło kryje się pod każdym z nich.',
  numbersOnly: 'Same numery',
  numbersAndTopics: 'Numery i hasła',
  startGame: 'Zaczynamy',
  saveSettings: 'Zapisz i graj dalej',

  pin: 'Odsłoń na dłużej',
  pinned: 'Kliknij, żeby zasłonić',
  hold: 'Przytrzymaj, żeby zobaczyć',
  holding: 'Puść, żeby zasłonić',
  handOver: 'Zasłoń i przekaż dalej',
  toTable: 'Wróć do stołu',

  topicsTitle: (t: TeamName) => `Podchodzi ${t.full}`,
  comesUp: (name: string) => `Podchodzi ${name}`,
  turnFor: (t: TeamName) => `Kolej ${t.of}.`,
  speaks: (name: string) => `Podpowiada ${name}.`,
  topicsLead: 'Razem albo po jednej osobie. Zapamiętajcie lub zapiszcie swoje cztery hasła.',
  codeLead:
    'Tylko jedna osoba, w każdej rundzie inna. Podaj po jednym skojarzeniu w tej kolejności.',
  codeLeadNumbers:
    'Tylko jedna osoba, w każdej rundzie inna. To numery Waszych haseł. Podaj po jednym skojarzeniu w tej kolejności.',

  round: (n: number) => `Runda ${n}`,
  minutes: (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
  tableTitle: (t: TeamName) => `Skojarzenia ${t.of}`,
  tableReady: 'Typy są zatwierdzone. Możecie razem odsłonić układ.',
  peekTopics: 'Hasła',
  peekCode: 'Układ',
  history: 'Poprzednie układy',
  openGuesses: 'Wpiszcie typy',
  reveal: 'Odsłoń układ',

  guessTitle: (t: TeamName) => `Typuje ${t.full}`,
  guessCover: (t: TeamName) =>
    `Weźcie urządzenie tak, żeby rywale nie widzieli ekranu. Odgadujecie układ ${t.of}.`,
  startGuess: 'Zaczynamy typować',
  guessRival: 'Dopasujcie numer hasła rywali do każdego skojarzenia.',
  confirmGuess: 'Zatwierdź i zasłoń',
  clue: (n: number) => `Skojarzenie ${n}`,
  /** Skojarzenia podane na głos. Całe „Skojarzenie 1” łamałoby się na małych kartach. */
  spoken: ['Pierwsze', 'Drugie', 'Trzecie'],

  resultTitle: 'Układ odsłonięty',
  resultLead: 'Punkty policzone z typów.',
  correct: 'Popraw wynik',
  corrected: 'Gotowe',
  noGuess: (t: TeamName) => `${t.subject} nie wpisała typu`,
  codeOf: (t: TeamName) => `Układ ${t.of}`,
  guessed: (code: string) => `Wpisany typ: ${code}`,
  leakNote: 'Rywale odgadli układ',
  nextTurn: (t: TeamName) => `Teraz tura ${t.of}`,
  nextRound: 'Następna runda',
  toTiebreak: 'Remis. Przejdź do dogrywki',
  endGame: 'Zakończ grę',

  tiebreakTitle: (t: TeamName) => `Dogrywka: ${t.full}`,
  tiebreakLead: 'Wpiszcie cztery hasła rywali. Kolejność i polskie znaki nie mają znaczenia.',
  topic: (n: number) => `Hasło ${n}`,
  submit: 'Zatwierdź',

  won: (t: TeamName) => `Wygrywa ${t.full}`,
  draw: 'Remis',
  over: 'Koniec gry',
  afterRounds: (n: number) => (n === 1 ? 'Po 1 rundzie' : `Po ${n} rundach`),
  secretTopics: 'Tajne hasła',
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
  stay: 'Gramy dalej',
  leaveGame: {
    device: {
      label: 'Wyjdź',
      title: 'Wyjść z gry?',
      note: 'Partia zostanie zapisana do czasu rozpoczęcia nowej.',
    },
    room: {
      label: 'Wyjdź z pokoju',
      title: 'Wyjść z pokoju?',
      note: 'Miejsce poczeka, więc możesz wrócić do tej partii.',
    },
  },
  endAsk: {
    title: 'Zakończyć grę?',
    note: 'Pokażemy hasła obu drużyn i do tej partii już nie wrócicie.',
    yes: 'Zakończ',
  },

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
    lobbyAlone: 'Gracie na tym urządzeniu i podajecie je sobie.',
    lobbyLive: 'Każda drużyna gra na swoim telefonie.',
    addPhone: 'Dołącz drugi telefon',
    startHere: 'Gramy na tym urządzeniu',
    guestPlaceholder: 'Imię',
    guestName: (t: TeamName) => `Dopisz osobę: ${t.full}`,
    addGuest: (t: TeamName) => `+ Dodaj: ${t.full}`,
    removeGuest: (name: string) => `Usuń: ${name}`,
    nameTaken: 'Takie imię już jest.',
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
    timer: 'Czas na ruch',
    noTimer: 'Bez limitu',
    waitForStart: (host: string) => `Grę zacznie ${host}.`,
    leave: 'Wyjdź z pokoju',
    leaveLobbyAsk: 'Wyjść? Twoje miejsce się zwolni.',
    leaveGameAsk: 'Wyjść? Miejsce poczeka, więc możesz wrócić do tej partii.',

    topics: (t: TeamName) => `Hasła ${t.of}`,
    topicsLead: 'Zapiszcie je tak, żeby rywale nie widzieli ekranu.',
    toGame: 'Przejdź do gry',
    ourTopics: 'Nasze hasła',

    ownTurn: 'Wasza tura',
    turnOf: (t: TeamName) => `Tura ${t.of}`,
    needInformer: 'Kto teraz podpowiada? W każdej rundzie powinien to być ktoś inny.',
    nowSpeaks: (name: string) => `Teraz podpowiada ${name}.`,
    claim: 'Ja podpowiadam',
    informs: 'podpowiada',
    informerIs: (name: string) =>
      `Podpowiada ${name}. Zapiszcie trzy skojarzenia i ustalcie, których haseł dotyczą.`,
    takeOver: 'Podpowiadaj za tę osobę, z nowym układem',
    rivalsTurn: 'Zapiszcie skojarzenia rywali i spróbujcie odgadnąć ich układ.',
    rivalsTurnListen:
      'Zapiszcie skojarzenia rywali. Od drugiej rundy spróbujecie odgadnąć ich układ.',
    confirm: 'Zatwierdź typ',
    revealAnyway: 'Odsłoń bez czekania na typy',

    waitForTiebreak: 'Odpowiedź wysłana. Czekamy na rywali.',
    toLobby: 'Wróć do pokoju',
    stall: {
      title: 'Gra stoi w miejscu',
      away: (names: string) => `Bez połączenia: ${names}.`,
      idle: (names: string) => `Długo bez ruchu: ${names}.`,
      note: 'Możesz wrócić z wszystkimi do pokoju, a partia poczeka.',
      wait: 'Poczekaj',
    },
    paused: {
      title: 'Gra przerwana',
      lead: (round: number) =>
        `Runda ${round} czeka tak, jak ją zostawiliście. Za brakującą osobę może dołączyć ktoś nowy.`,
      waitFor: (host: string) => `Dalej poprowadzi ${host}.`,
      resume: 'Wróć do gry',
      reset: 'Zresetuj grę',
      resetAsk: {
        title: 'Zresetować grę?',
        note: 'Przerwana partia przepadnie razem z punktami. Nowa zacznie się od nowych haseł.',
        yes: 'Zresetuj',
        no: 'Anuluj',
      },
      leaveAsk: 'Wyjść? Miejsce w przerwanej partii poczeka.',
    },
    waitForRematch: (host: string) => `Rewanż może zacząć ${host}.`,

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
    ours: 'Nasze skojarzenia',
    theirs: 'Skojarzenia rywali',
    /** Na przełączniku, żeby obie strony mieściły się w jednym rzędzie na telefonie. */
    oursShort: 'Nasze',
    theirsShort: 'Rywali',
    clue: 'Skojarzenie',
    picked: 'Nasz typ',
    real: 'Prawdziwy',
    none: '–',
    unknown: '?',
    emptyTheirs: 'Skojarzenia rywali pojawią się tu, gdy zaczniecie odgadywać ich układ.',
  },

  online: {
    timeLeft: 'Pozostały czas',

    youWrite: 'Teraz podpowiadasz',
    youWriteLead: 'Napisz po jednym skojarzeniu do każdego numeru. Zobaczą je też rywale.',
    clueFor: (n: number) => `Skojarzenie do numeru ${n}`,
    sendClues: 'Wyślij skojarzenia',
    clueProblems: {
      clue_missing: 'Wpisz wszystkie trzy skojarzenia.',
      clue_too_long: 'Skojarzenie może mieć najwyżej 40 znaków.',
      clue_is_topic: 'Skojarzeniem nie może być żadne z Waszych haseł.',
      clue_is_number: 'Skojarzeniem nie może być sama liczba.',
      clue_repeated: 'Każdego skojarzenia można użyć tylko raz w całej partii.',
    } as Partial<Record<ErrorCode, string>>,
    writes: (name: string) => `${name} pisze skojarzenia`,
    cluesSent: 'Skojarzenia wysłane',

    teamGuessesLead: 'Czytasz czat, ale napiszesz dopiero po odsłonięciu układu.',
    guessOwn: 'Odgadnijcie swój układ',
    guessOwnLead: 'Stuknij numer, do którego pasuje skojarzenie.',
    interceptLead: 'Stuknij numer, pod którym są podobne skojarzenia.',
    noClue: 'brak skojarzenia',

    revealed: (t: TeamName, code: string) => `Układ ${t.of}: ${code}`,
    next: 'Dalej',
    nextBy: (host: string) => `Dalej przejdzie ${host} albo zegar.`,

    archive: (t: TeamName) => `Archiwum ${t.of}`,
    ownArchive: 'Wasze hasła i skojarzenia',
    rivalArchive: 'Skojarzenia rywali',
    noClues: 'bez skojarzeń',

    messages: 'Wiadomości',
    toChat: (last: string) => `Przejdź do czatu. ${last}`,
    openChat: (line: string) => `Otwórz czat. ${line}`,
    chatEmpty: 'Rywale nie widzą tego, co tu napiszecie.',
    chatMuted: 'Napiszesz, gdy Twój układ zostanie odsłonięty.',
    send: 'Wyślij',
  },
} as const;

export interface GuideEntry {
  readonly title: string;
  readonly body: string;
}

export const installedHow = (browser: Browser): GuideEntry => ({
  title: 'Jak ją otworzyć',
  body:
    browser === 'android'
      ? 'Stuknij ikonę Aluzji na ekranie głównym telefonu.'
      : browser === 'brave'
        ? 'Kliknij kwadrat ze strzałką po prawej stronie paska adresu. Możesz też wybrać ikonę Aluzji na pulpicie albo w menu Start.'
        : 'Kliknij ikonę Aluzji na pulpicie albo w menu Start.',
});

export const installWhy: GuideEntry = {
  title: 'Co to daje',
  body: 'Aluzja dostaje własną ikonę i otwiera się w osobnym oknie. Gra na jednym urządzeniu działa wtedy także bez internetu.',
};

/** Nazwy przycisków pochodzą z polskich stron pomocy Apple, Google i Microsoftu. */
export const installing: Record<Browser, GuideEntry> = {
  ios: {
    title: 'iPhone i iPad',
    body: 'Otwórz grę w Safari. Wybierz „Udostępnij”, potem „Do ekranu głównego”, włącz „Otwórz jako aplikację www” i stuknij „Dodaj”. Link z zaproszeniem otworzy się w Safari, więc w aplikacji wpisz kod pokoju.',
  },
  android: {
    title: 'Android',
    body: 'Otwórz menu przeglądarki i wybierz „Zainstaluj” albo dodanie do ekranu głównego.',
  },
  chrome: {
    title: 'Chrome',
    body: 'Otwórz menu z trzema kropkami, a w nim „Przesyłaj, zapisuj i udostępniaj”. Wybierz „Zainstaluj stronę jako aplikację”.',
  },
  brave: {
    title: 'Brave',
    body: 'Wybierz ikonę instalacji po prawej stronie paska adresu. Jeśli jej nie widać, otwórz menu z trzema kreskami i znajdź instalację tam, gdzie zapisuje się i udostępnia strony.',
  },
  edge: {
    title: 'Edge',
    body: 'Otwórz menu z trzema kropkami, a w nim „Więcej narzędzi” i „Aplikacje”. Wybierz „Zainstaluj tę witrynę jako aplikację”.',
  },
  firefox: {
    title: 'Firefox',
    body: 'Otwórz ten adres w Chrome, Edge albo Brave i wybierz tam ten sam przycisk. W Firefoksie możesz dalej grać w karcie.',
  },
  safari: {
    title: 'Safari na Macu',
    body: 'Otwórz menu „Plik” i wybierz „Dodaj do Docka”.',
  },
};
