import {
  type Mode,
  type Outcome,
  type Rules,
  type Team,
  type TeamNames,
  THEMES,
  type Theme,
} from '@przeciek/engine';
import { type GuideEntry, type TeamName, text } from './text';
import type { IconName } from './ui/Icon';

/**
 * Motyw to słownik gry: jak nazywają się drużyny, podpowiadająca osoba, plus i minus oraz co
 * opowiadamy o wyniku. Skojarzenie, układ, hasło i numer brzmią wszędzie tak samo, żeby zasad uczyć się raz.
 */
interface Vocabulary {
  readonly name: string;
  readonly tag: string;
  readonly teams: Readonly<Record<Team, { name: string; of: string; icon: IconName }>>;
  /** Rodzaj drużyny, zawsze rodzaju żeńskiego: „obie”, „druga”, „odgadła”. */
  readonly group: {
    readonly one: string;
    /** Kogo: czat „redakcji”. */
    readonly of: string;
    /** W kim: w każdej „redakcji”. */
    readonly in: string;
    /** Na kogo: czekamy na „redakcję”. */
    readonly to: string;
    /** Obie „redakcje”. */
    readonly many: string;
    /** Obu „redakcji”. */
    readonly ofMany: string;
  };
  /** Osoba, która podpowiada, zawsze rodzaju męskiego. */
  readonly informer: { readonly one: string; readonly many: string; readonly become: string };
  /** Punkt za odgadnięcie układu rywali. */
  readonly plus: Point & { readonly icon: IconName };
  /** Punkt karny za nieodgadnięcie własnego układu. */
  readonly minus: Point;
  /** Odgadywanie układu rywali: „Przechwyćcie”, „przechwycić”, „przechwyciła”. */
  readonly crack: { readonly order: string; readonly to: string; readonly did: string };
  readonly story: {
    /** Swoi odgadli, rywale nie. */
    readonly safe: string;
    /** Odgadli i swoi, i rywale. */
    readonly leaked: string;
    /** Nie odgadł nikt. */
    readonly slipped: string;
    /** Odgadli tylko rywale. */
    readonly both: string;
    readonly won: string;
  };
}

interface Point {
  readonly one: string;
  /** Dostaje „wpadkę”. */
  readonly to: string;
  readonly many: string;
  readonly ofMany: string;
  /** Na początku zdania: „Dwie wpadki”. */
  readonly two: string;
  readonly our: string;
}

const VOCABULARY: Readonly<Record<Theme, Vocabulary>> = {
  zwykly: {
    name: 'Bez motywu',
    tag: 'Zwykłe słowa, bez przebrania.',
    teams: {
      morning: { name: 'Drużyna A', of: 'drużyny A', icon: 'circle' },
      evening: { name: 'Drużyna B', of: 'drużyny B', icon: 'square' },
    },
    group: {
      one: 'drużyna',
      of: 'drużyny',
      in: 'drużynie',
      to: 'drużynę',
      many: 'drużyny',
      ofMany: 'drużyn',
    },
    informer: { one: 'podpowiadający', many: 'podpowiadający', become: 'podpowiadającym' },
    plus: {
      one: 'trafienie',
      to: 'trafienie',
      many: 'trafienia',
      ofMany: 'trafień',
      two: 'Dwa trafienia',
      our: 'nasze trafienie',
      icon: 'check',
    },
    minus: {
      one: 'pomyłka',
      to: 'pomyłkę',
      many: 'pomyłki',
      ofMany: 'pomyłek',
      two: 'dwie pomyłki',
      our: 'nasza pomyłka',
    },
    crack: { order: 'Odgadnijcie', to: 'odgadnąć', did: 'odgadła' },
    story: {
      safe: 'Swoi zrozumieli, a rywale nie.',
      leaked: 'Zrozumieli swoi, ale rywale też.',
      slipped: 'Swoi nie zrozumieli podpowiadającego.',
      both: 'Rywale zrozumieli, a swoi nie.',
      won: 'Podpowiadali jasno dla swoich i niejasno dla rywali.',
    },
  },
  przeciek: {
    name: 'Przeciek',
    tag: 'Dwie redakcje i jedna tajemnica za dużo.',
    teams: {
      morning: { name: 'Poranna', of: 'Porannej', icon: 'sun' },
      evening: { name: 'Wieczorna', of: 'Wieczornej', icon: 'moon' },
    },
    group: {
      one: 'redakcja',
      of: 'redakcji',
      in: 'redakcji',
      to: 'redakcję',
      many: 'redakcje',
      ofMany: 'redakcji',
    },
    informer: { one: 'informator', many: 'informatorzy', become: 'informatorem' },
    plus: {
      one: 'przeciek',
      to: 'przeciek',
      many: 'przecieki',
      ofMany: 'przecieków',
      two: 'Dwa przecieki',
      our: 'nasz przeciek',
      icon: 'drop',
    },
    minus: {
      one: 'wpadka',
      to: 'wpadkę',
      many: 'wpadki',
      ofMany: 'wpadek',
      two: 'dwie wpadki',
      our: 'nasza wpadka',
    },
    crack: { order: 'Przechwyćcie', to: 'przechwycić', did: 'przechwyciła' },
    story: {
      safe: 'Wiadomość dotarła do swoich i nic nie wyciekło.',
      leaked: 'Swoi zrozumieli, ale rywale też. Jutro będzie o tym w gazetach.',
      slipped: 'Pomyłka w druku. Swoi nie zrozumieli informatora.',
      both: 'Rywale zrozumieli więcej niż swoi. To materiał na pierwszą stronę.',
      won: 'Ich wydanie sprzedało się do ostatniego egzemplarza.',
    },
  },
  'trzy-po-trzy': {
    name: 'Trzy po trzy',
    tag: 'Mówcie bez sensu, byle z sensem dla swoich.',
    teams: {
      morning: { name: 'Trele', of: 'Treli', icon: 'notes' },
      evening: { name: 'Morele', of: 'Moreli', icon: 'slice' },
    },
    group: {
      one: 'ekipa',
      of: 'ekipy',
      in: 'ekipie',
      to: 'ekipę',
      many: 'ekipy',
      ofMany: 'ekip',
    },
    informer: { one: 'gawędziarz', many: 'gawędziarze', become: 'gawędziarzem' },
    plus: {
      one: 'olśnienie',
      to: 'olśnienie',
      many: 'olśnienia',
      ofMany: 'olśnień',
      two: 'Dwa olśnienia',
      our: 'nasze olśnienie',
      icon: 'bulb',
    },
    minus: {
      one: 'gafa',
      to: 'gafę',
      many: 'gafy',
      ofMany: 'gaf',
      two: 'dwie gafy',
      our: 'nasza gafa',
    },
    crack: { order: 'Rozgryźcie', to: 'rozgryźć', did: 'rozgryzła' },
    story: {
      safe: 'Dla rywali bełkot, a dla swoich pełny sens.',
      leaked: 'Za dużo sensu w tym bezsensie. Rywale też zrozumieli.',
      slipped: 'Nawet swoi usłyszeli tylko trzy po trzy.',
      both: 'Rywale zrozumieli, a swoi nie. Większej gafy dziś nie będzie.',
      won: 'Tylko oni wiedzieli, co mówią.',
    },
  },
  cynk: {
    name: 'Cynk',
    tag: 'Dajcie cynk swoim, zanim zrobią to rywale.',
    teams: {
      morning: { name: 'Miedź', of: 'Miedzi', icon: 'atom' },
      evening: { name: 'Kobalt', of: 'Kobaltu', icon: 'flask' },
    },
    group: {
      one: 'pracownia',
      of: 'pracowni',
      in: 'pracowni',
      to: 'pracownię',
      many: 'pracownie',
      ofMany: 'pracowni',
    },
    informer: { one: 'laborant', many: 'laboranci', become: 'laborantem' },
    plus: {
      one: 'cynk',
      to: 'cynk',
      many: 'cynki',
      ofMany: 'cynków',
      two: 'Dwa cynki',
      our: 'nasz cynk',
      icon: 'lightning',
    },
    minus: {
      one: 'niewypał',
      to: 'niewypał',
      many: 'niewypały',
      ofMany: 'niewypałów',
      two: 'dwa niewypały',
      our: 'nasz niewypał',
    },
    crack: { order: 'Rozpracujcie', to: 'rozpracować', did: 'rozpracowała' },
    story: {
      safe: 'Mieszanina stabilna. Swoi wiedzą, rywale nie.',
      leaked: 'Ktoś dał cynk. Rywale znają cały skład.',
      slipped: 'Doświadczenie się nie udało. Swoi nie rozpoznali składników.',
      both: 'Wybuch w pracowni. Rywale rozpoznali skład, a swoi nie.',
      won: 'Ich wzór okazał się bezbłędny.',
    },
  },
  podsluch: {
    name: 'Podsłuch',
    tag: 'Mówcie cicho, ściany mają uszy.',
    teams: {
      morning: { name: 'Szepty', of: 'Szeptów', icon: 'ear' },
      evening: { name: 'Echa', of: 'Ech', icon: 'broadcast' },
    },
    group: {
      one: 'stacja',
      of: 'stacji',
      in: 'stacji',
      to: 'stację',
      many: 'stacje',
      ofMany: 'stacji',
    },
    informer: { one: 'nadawca', many: 'nadawcy', become: 'nadawcą' },
    plus: {
      one: 'podsłuch',
      to: 'podsłuch',
      many: 'podsłuchy',
      ofMany: 'podsłuchów',
      two: 'Dwa podsłuchy',
      our: 'nasz podsłuch',
      icon: 'microphone',
    },
    minus: {
      one: 'zakłócenie',
      to: 'zakłócenie',
      many: 'zakłócenia',
      ofMany: 'zakłóceń',
      two: 'dwa zakłócenia',
      our: 'nasze zakłócenie',
    },
    crack: { order: 'Podsłuchajcie', to: 'podsłuchać', did: 'podsłuchała' },
    story: {
      safe: 'U swoich czysty sygnał, a u rywali tylko szum.',
      leaked: 'Ściany miały uszy. Rywale usłyszeli wszystko.',
      slipped: 'Same trzaski. Swoi nie zrozumieli nadawcy.',
      both: 'Rywale odebrali sygnał lepiej niż swoi.',
      won: 'Ich fale niosły najdalej.',
    },
  },
  zmowa: {
    name: 'Zmowa',
    tag: 'Umówcie się tak, żeby nikt nie wiedział.',
    teams: {
      morning: { name: 'Lisy', of: 'Lisów', icon: 'paw' },
      evening: { name: 'Kruki', of: 'Kruków', icon: 'bird' },
    },
    group: {
      one: 'szajka',
      of: 'szajki',
      in: 'szajce',
      to: 'szajkę',
      many: 'szajki',
      ofMany: 'szajek',
    },
    informer: { one: 'herszt', many: 'hersztowie', become: 'hersztem' },
    plus: {
      one: 'donos',
      to: 'donos',
      many: 'donosy',
      ofMany: 'donosów',
      two: 'Dwa donosy',
      our: 'nasz donos',
      icon: 'megaphone',
    },
    minus: {
      one: 'wsypa',
      to: 'wsypę',
      many: 'wsypy',
      ofMany: 'wsyp',
      two: 'dwie wsypy',
      our: 'nasza wsypa',
    },
    crack: { order: 'Zdemaskujcie', to: 'zdemaskować', did: 'zdemaskowała' },
    story: {
      safe: 'Zmowa trwa, a rywale niczego nie podejrzewają.',
      leaked: 'Ktoś doniósł. Rywale znają cały plan.',
      slipped: 'Swoi poszli w złym kierunku. Plan spalił na panewce.',
      both: 'Rywale znali plan lepiej niż wspólnicy.',
      won: 'Zmówili się najlepiej i nikt im tego nie udowodni.',
    },
  },
  wiatry: {
    name: 'Na cztery wiatry',
    tag: 'Cztery hasła, dwa wiatry i jedna tajemnica.',
    teams: {
      morning: { name: 'Halny', of: 'Halnego', icon: 'mountains' },
      evening: { name: 'Bryza', of: 'Bryzy', icon: 'sailboat' },
    },
    group: {
      one: 'załoga',
      of: 'załogi',
      in: 'załodze',
      to: 'załogę',
      many: 'załogi',
      ofMany: 'załóg',
    },
    informer: { one: 'sternik', many: 'sternicy', become: 'sternikiem' },
    plus: {
      one: 'podmuch',
      to: 'podmuch',
      many: 'podmuchy',
      ofMany: 'podmuchów',
      two: 'Dwa podmuchy',
      our: 'nasz podmuch',
      icon: 'wind',
    },
    minus: {
      one: 'mielizna',
      to: 'mieliznę',
      many: 'mielizny',
      ofMany: 'mielizn',
      two: 'dwie mielizny',
      our: 'nasza mielizna',
    },
    crack: { order: 'Wytropcie', to: 'wytropić', did: 'wytropiła' },
    story: {
      safe: 'Kurs utrzymany, a rywale stoją we mgle.',
      leaked: 'Wiatr zaniósł tajemnicę prosto do rywali.',
      slipped: 'Swoi pomylili kierunki i osiedli na mieliźnie.',
      both: 'Swoi na mieliźnie, a rywale już w porcie.',
      won: 'Dopłynęli na pełnych żaglach.',
    },
  },
  golebnik: {
    name: 'Gołębnik',
    tag: 'Wyślijcie wiadomość, zanim złapie ją sroka.',
    teams: {
      morning: { name: 'Sroki', of: 'Srok', icon: 'feather' },
      evening: { name: 'Gołębie', of: 'Gołębi', icon: 'bird' },
    },
    group: {
      one: 'gromada',
      of: 'gromady',
      in: 'gromadzie',
      to: 'gromadę',
      many: 'gromady',
      ofMany: 'gromad',
    },
    informer: { one: 'posłaniec', many: 'posłańcy', become: 'posłańcem' },
    plus: {
      one: 'list',
      to: 'list',
      many: 'listy',
      ofMany: 'listów',
      two: 'Dwa listy',
      our: 'nasz list',
      icon: 'letter',
    },
    minus: {
      one: 'zguba',
      to: 'zgubę',
      many: 'zguby',
      ofMany: 'zgub',
      two: 'dwie zguby',
      our: 'nasza zguba',
    },
    crack: { order: 'Przejmijcie', to: 'przejąć', did: 'przejęła' },
    story: {
      safe: 'Wiadomość doleciała do swoich i nikt jej nie otworzył.',
      leaked: 'Wiadomość doleciała, ale rywale zdążyli ją przeczytać.',
      slipped: 'Ptak zabłądził. Swoi nie odczytali wiadomości.',
      both: 'Wiadomość mają rywale, a swoi wciąż patrzą w niebo.',
      won: 'Ich wiadomości trafiały pod dobry adres.',
    },
  },
  'drugie-dno': {
    name: 'Drugie dno',
    tag: 'Nic nie jest tym, na co wygląda.',
    teams: {
      morning: { name: 'Walizki', of: 'Walizek', icon: 'suitcase' },
      evening: { name: 'Parasole', of: 'Parasoli', icon: 'umbrella' },
    },
    group: {
      one: 'siatka',
      of: 'siatki',
      in: 'siatce',
      to: 'siatkę',
      many: 'siatki',
      ofMany: 'siatek',
    },
    informer: { one: 'przemytnik', many: 'przemytnicy', become: 'przemytnikiem' },
    plus: {
      one: 'rewizja',
      to: 'rewizję',
      many: 'rewizje',
      ofMany: 'rewizji',
      two: 'Dwie rewizje',
      our: 'nasza rewizja',
      icon: 'lens',
    },
    minus: {
      one: 'konfiskata',
      to: 'konfiskatę',
      many: 'konfiskaty',
      ofMany: 'konfiskat',
      two: 'dwie konfiskaty',
      our: 'nasza konfiskata',
    },
    crack: { order: 'Prześwietlcie', to: 'prześwietlić', did: 'prześwietliła' },
    story: {
      safe: 'Skrytka cała. Rywale widzieli tylko złożone koszule.',
      leaked: 'Rywale zajrzeli pod podszewkę i znaleźli wszystko.',
      slipped: 'Swoi nie znaleźli drugiego dna.',
      both: 'Rywale znaleźli skrytkę, a swoi nadal szukają.',
      won: 'Przewieźli wszystko, co mieli przewieźć.',
    },
  },
};

const capital = (word: string) => word.charAt(0).toLocaleUpperCase('pl') + word.slice(1);

const custom = (name: string): TeamName => ({
  name,
  of: `drużyny ${name}`,
  full: `drużyna ${name}`,
  subject: `Drużyna ${name}`,
});

/**
 * W „Przecieku” nazwa jest przymiotnikiem, więc sama wystarcza za podmiot. Bez motywu nazwa
 * zawiera już słowo „drużyna”.
 */
function themed(theme: Theme, team: Team): TeamName {
  const { group, teams } = VOCABULARY[theme];
  const { name, of } = teams[team];
  if (theme === 'przeciek') return { name, of, full: `Redakcja ${name}`, subject: name };
  if (theme === 'zwykly') return { name, of, full: name.replace('D', 'd'), subject: name };
  const full = `${group.one} ${name}`;
  return { name, of, full, subject: capital(full) };
}

export const teamNamesOf = (
  { morning, evening }: TeamNames,
  theme: Theme,
): Readonly<Record<Team, TeamName>> => ({
  morning: morning ? custom(morning) : themed(theme, 'morning'),
  evening: evening ? custom(evening) : themed(theme, 'evening'),
});

/** Teksty, w których padają słowa z motywu. Pozostałe są w `text`. */
function wording({ name, tag, teams, group, informer, plus, minus, crack, story }: Vocabulary) {
  const whenDone = `Gdy obie ${group.many} skończą zgadywać`;
  return {
    name,
    tag,
    plus: plus.one,
    minus: minus.one,
    crests: { morning: teams.morning.icon, evening: teams.evening.icon },
    plusIcon: plus.icon,

    leaks: capital(plus.many),
    slips: capital(minus.many),
    scoreLine: (team: string, leaks: string, slips: string) =>
      `${team}: ${plus.many} ${leaks}, ${minus.many} ${slips}`,
    scoringNotes: {
      marks: `Ustalacie wynik w rozmowie, a potem zaznaczacie tylko ${plus.to} albo ${minus.to}.`,
      guesses: `Każda ${group.one} po kryjomu wpisuje swój typ, a aplikacja przyznaje punkty.`,
      none: 'Aplikacja tylko losuje i pilnuje kolejki. Punkty liczycie sami i sami kończycie grę.',
    },
    limit: {
      leaks: `${capital(plus.many)} do wygranej`,
      slips: `${capital(minus.many)} do przegranej`,
    },
    limitNote: {
      leaks: `${capital(group.one)} dostaje ${plus.to}, gdy odgadnie układ rywali.`,
      slips: `${capital(group.one)} dostaje ${minus.to}, gdy nie odgadnie własnego układu.`,
    },
    informerSees: `${capital(informer.one)} widzi`,

    codeTitle: (t: TeamName) => `Podchodzi ${informer.one} ${t.of}`,
    tableAlone: (t: TeamName) =>
      `${capital(informer.one)} ${t.of} mówi na głos trzy skojarzenia, a jego ${group.one} odgaduje układ. Rywale typują od drugiej rundy, gdy znają już wcześniejsze skojarzenia.`,
    tableBoth: (t: TeamName) =>
      `${capital(informer.one)} ${t.of} mówi na głos trzy skojarzenia. Układ odgadują obie ${group.many}: najpierw rywale, potem swoi.`,
    turnEnd: {
      marks: `${whenDone}, ${informer.one} mówi prawdziwy układ. Zaznaczcie, co się stało.`,
      none: `${whenDone}, ${informer.one} mówi prawdziwy układ. Punkty liczycie sami.`,
    },
    guessOwn: `Dopasujcie numer swojego hasła do każdego skojarzenia. ${capital(informer.one)} nie podpowiada.`,
    slip: (t: TeamName) => `${capital(minus.one)} ${t.of}`,
    slipNote: `Własna ${group.one} nie odgadła`,
    leak: (t: TeamName) => `${capital(plus.one)} dla ${t.of}`,

    modeNotes: {
      live: `Siedzicie razem. Skojarzenia mówicie na głos i zapisujecie na kartkach. Wystarczy jedno urządzenie albo po telefonie na ${group.to}.`,
      online: `Skojarzenia piszecie w aplikacji, a dziennik zapisuje je razem z typami, układami i punktami. ${capital(group.one)} naradza się na czacie, ale możecie też siedzieć razem.`,
    } satisfies Record<Mode, string>,
    timerNote: {
      live: 'Zegar tylko przypomina, a turę i tak kończycie sami.',
      online: `Tyle ma ${informer.one} na skojarzenia, a potem ${group.many} na typ. Po czasie gra idzie dalej.`,
    } satisfies Record<Mode, string>,
    notReady: (min: number) =>
      min === 1
        ? `W każdej ${group.in} musi być przynajmniej jeden telefon.`
        : `W każdej ${group.in} muszą być przynajmniej ${min} osoby.`,
    informerMarks: `${whenDone}, wynik zaznaczy ${informer.one} na swoim telefonie.`,
    informerEnds: `${whenDone}, turę zakończy ${informer.one} na swoim telefonie.`,
    waitForGuess: `Typ zatwierdzony. Czekamy na drugą ${group.to}.`,
    gameRules: (
      mode: Mode,
      { scoring, leaks, slips, rivalsFrom, packs }: Rules,
      timerSec: number | null,
    ) => {
      const points =
        scoring === 'none'
          ? 'bez punktów'
          : `punkty ${scoring === 'marks' ? 'ręcznie' : 'automatycznie'}, ${plus.many} do wygranej: ${leaks}, ${minus.many} do przegranej: ${slips}`;
      const time =
        timerSec === null ? 'bez limitu czasu' : `czas na ruch ${text.minutes(timerSec)}`;
      // Bez motywu nie ma o czym mówić, bo to zwykły stan gry.
      const motif = name === VOCABULARY.zwykly.name ? '' : `Motyw: ${name}. `;
      return `Gra ${mode === 'live' ? 'na żywo' : 'przez internet'}: ${points}, rywale zgadują od rundy ${rivalsFrom}, ${time}. ${motif}Hasła: ${packs.map((p) => text.packNames[p]).join(', ')}.`;
    },

    notebook: {
      ourLeak: `+ ${plus.our}`,
      theirLeak: `+ ${plus.one} rywali`,
      ourSlip: `− ${minus.our}`,
      theirSlip: `− ${minus.one} rywali`,
      emptyOurs: `Skojarzenia pojawią się tu, gdy ${informer.many} obu ${group.ofMany} je wyślą.`,
    },

    whileWriting: `Czat już działa. ${capital(informer.one)} go czyta, ale nie może nic napisać.`,
    waitForRivalClues: `Czekamy, aż ${informer.one} rywali wyśle swoje.`,
    teamGuesses: `${capital(group.one)} odgaduje Twój układ`,
    intercept: (t: TeamName) => `${crack.order} układ ${t.of}`,
    onlyRead: (from: number) =>
      from === 2
        ? `Zapamiętajcie te skojarzenia. Od drugiej rundy spróbujecie ${crack.to} układ rywali.`
        : 'Zapamiętajcie te skojarzenia.',
    ownOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
      hit
        ? `${t.subject} odgadła swój układ`
        : `${capital(minus.one)} ${t.of}, ${guess ? `typ\u00a0${guess}` : 'brak typu'}`,
    rivalOutcome: (t: TeamName, hit: boolean, guess: string | null) =>
      hit
        ? `${capital(plus.one)} dla ${t.of}, trafiony typ`
        : `${t.subject} nie ${crack.did} układu, ${guess ? `typ\u00a0${guess}` : 'brak typu'}`,
    /** Jedno zdanie o tym, jak skończyło się odgadywanie układu. */
    story: (own: Outcome, rival: Outcome) => {
      if (own !== 'hit') return rival === 'hit' ? story.both : story.slipped;
      if (!rival) return 'Swoi odgadli układ, a rywale nie typowali.';
      return rival === 'hit' ? story.leaked : story.safe;
    },
    wonStory: story.won,
    chat: `Czat ${group.of}`,
    write: `Napisz do ${group.of}`,

    /** Zasady dla kogoś, kto gra pierwszy raz. */
    howTo: {
      topics: `Wasza ${group.one} ma cztery tajne hasła. Są te same przez całą grę.`,
      code: `Jedna osoba zostaje ${informer.become}. Losuje trzy numery i do każdego podaje skojarzenie.`,
      own: `Znacie hasła, więc z samych skojarzeń odgadujecie numery. Błędny typ to ${minus.one}.`,
      ownDone: 'Zgadza się',
      rivals: `Rywale słyszą to samo, ale nie znają haseł. Od drugiej rundy też zgadują. Gdy im się uda, mają ${plus.to}.`,
      rivalsDone: 'Tym razem pudło',
      win: `${plus.two} wygrywają`,
      lose: `${capital(minus.two)} przegrywają`,
      tip: 'Mów jasno dla swoich i mgliście dla rywali.',
    },
    rules: [
      {
        title: 'Na żywo',
        body: `Zaczyna jedna ${group.one}. Jej ${informer.one} mówi skojarzenia na głos i wszyscy je zapisują. Gdy układ jest już znany, to samo robi druga.`,
      },
      {
        title: 'Przez internet',
        body: `${capital(informer.many)} obu ${group.ofMany} piszą skojarzenia jednocześnie, a potem wszyscy odgadują najpierw układ jednej ${group.of}, a po nim drugiej. ${capital(group.one)} naradza się na czacie, którego rywale nie widzą. Dziennik zapisuje wszystkie skojarzenia, typy i układy, a przy rundzie stawia plus za ${plus.to} i minus za ${minus.to}.`,
      },
      {
        title: 'Skojarzenia',
        body: 'Skojarzenie dotyczy znaczenia hasła, nie jego liter ani brzmienia. Liczy się każde znaczenie, więc do „zamka” pasuje i księżniczka, i kurtka. Skojarzenie nie może zawierać słowa z hasła. Nie używajcie dwa razy tego samego. Hasła nie zmieniają się do końca gry, więc każde skojarzenie zostaje rywalom w pamięci.',
      },
      {
        title: 'Koniec',
        body: `Wynik sprawdza się po turach obu ${group.ofMany}, żeby miały równe szanse. Po ośmiu rundach albo gdy obie ${group.many} kończą naraz, liczą się punkty: ${plus.one} +1, ${minus.one} −1. Przy remisie zgadujecie hasła rywali.`,
      },
      {
        title: 'Ustawienia',
        body: `Przed grą możecie wybrać motyw i paczki haseł oraz zmienić liczbę ${plus.ofMany} i ${minus.ofMany} do końca, limit czasu i to, czy rywale zgadują już w pierwszej rundzie.`,
      },
    ] as readonly GuideEntry[],
  };
}

export type Wording = ReturnType<typeof wording>;

const WORDINGS = Object.fromEntries(
  THEMES.map((theme) => [theme, wording(VOCABULARY[theme])]),
) as Readonly<Record<Theme, Wording>>;

export const wordingOf = (theme: Theme): Wording => WORDINGS[theme];
