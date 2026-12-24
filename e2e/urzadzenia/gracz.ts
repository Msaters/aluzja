/** Tyle wystarczy, żeby grać: ta sama obsługa Playwrighta i prawdziwego Safari. Selektory to XPath. */
export interface Device {
  open(url: string): Promise<void>;
  count(xpath: string): Promise<number>;
  text(xpath: string): Promise<string>;
  attribute(xpath: string, name: string): Promise<string | null>;
  click(xpath: string): Promise<void>;
  type(xpath: string, value: string): Promise<void>;
  /** Uruchamia kod na stronie i zwraca jego wynik. */
  run<T>(script: string): Promise<T>;
  /** Zdjęcie całego ekranu urządzenia, razem z klawiaturą i paskami przeglądarki. */
  photo(name: string): Promise<void>;
  /** Odkłada przeglądarkę na podany czas, tak jak po wyjściu do innej aplikacji. */
  putAway?(ms: number): Promise<void>;
  /** Trzyma palec na przycisku i w tym czasie robi zdjęcie. */
  hold?(name: string, photo: string): Promise<void>;
  /** Powolny symulator: wyjście do innej aplikacji i przytrzymanie sprawdzamy dopiero po partii. */
  readonly slow?: boolean;
  close(): Promise<void>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const button = (name: string) =>
  `//button[@aria-label="${name}" or (not(@aria-label) and normalize-space(.)="${name}")]`;
const TITLE = '//h1';
const CLUES = '//input[starts-with(@aria-label, "Skojarzenie do numeru")]';
const TOPICS = '//label[starts-with(normalize-space(.), "Hasło ")]//input';
const LOST = '//*[@role="status" and contains(., "Brak połączenia")]';
const PICK = [1, 2, 3];

export interface Report {
  readonly name: string;
  readonly browser: string;
  readonly result: string;
  readonly seen: string[];
  readonly problems: string[];
}

/** Prawdziwy palec na przycisku z sekretem: czy przeglądarka nie zaznacza tekstu i nie otwiera menu. */
export async function holdSecret(device: Device, link: string): Promise<string[]> {
  if (!device.hold) return [];
  const problems: string[] = [];
  const steady = async (xpath: string) => {
    for (let tries = 40; !(await device.count(xpath)); tries--) {
      if (tries === 0) throw new Error(`brak na ekranie: ${xpath}`);
      await sleep(250);
    }
  };
  await device.open(link.split('#')[0] as string);
  await steady(button('Gra na jednym urządzeniu'));
  await device.click(button('Gra na jednym urządzeniu'));
  await steady(button('Zaczynamy'));
  await device.click(button('Zaczynamy'));
  const next = button('Zasłoń i przekaż dalej');
  await steady(next);
  if ((await device.attribute(next, 'disabled')) === null)
    problems.push('można przekazać urządzenie bez sprawdzenia tematów');
  await device.hold('Przytrzymaj, żeby zobaczyć', 'przytrzymanie');
  await sleep(500);
  if ((await device.attribute(next, 'disabled')) !== null)
    problems.push('przytrzymanie palca nie pokazało tematów');
  if (await device.count('//main//li')) problems.push('tematy widać po puszczeniu palca');
  await device.photo('po-przytrzymaniu');
  return problems;
}

/** Ktoś zerka do innej aplikacji i wraca. Gra ma się sama połączyć i dogonić resztę. */
export async function lookAway(device: Device): Promise<string[]> {
  if (!device.putAway) return [];
  await device.putAway(15_000);
  const back = Date.now();
  while ((await device.count(LOST)) && Date.now() - back < 20_000) await sleep(200);
  console.log(`powrót z innej aplikacji, połączenie po ${Date.now() - back} ms`);
  await device.photo('po-powrocie');
  return (await device.count(LOST)) ? ['po powrocie do gry nie wróciło połączenie'] : [];
}

interface Game {
  /** Link do pokoju albo sam adres gry. Z samym adresem gracz zakłada pokój i zostaje gospodarzem. */
  link: string;
  name: string;
  minutes: number;
  /** Na ile osób czeka gospodarz, zanim zacznie. */
  players: number;
  /** Ile minut na nie czeka. Tyle samo dołączający czekają na początek partii. */
  wait: number;
  onRoom?: (link: string) => void;
}

/** Wchodzi do pokoju i gra do końca partii. Gra słabo, bo sprawdza urządzenie, a nie rywali. */
export async function play(
  device: Device,
  { link, name, minutes, players, wait, onRoom }: Game,
): Promise<Report> {
  const seen: string[] = [];
  const problems: string[] = [];
  let end = Date.now() + (minutes + wait) * 60_000;
  const log = (what: string) => {
    seen.push(what);
    console.log(`${new Date().toISOString().slice(11, 19)} ${name}: ${what}`);
  };
  const waitFor = async (xpath: string, seconds = 20) => {
    const until = Date.now() + seconds * 1000;
    while (!(await device.count(xpath))) {
      if (Date.now() > until) throw new Error(`${name}: brak na ekranie: ${xpath}`);
      await sleep(250);
    }
  };
  const check = async (where: string) => {
    const sideways = await device.run<number>(
      'return document.documentElement.scrollWidth - document.documentElement.clientWidth',
    );
    if (sideways > 0) problems.push(`${where}: ekran szerszy od urządzenia o ${sideways} px`);
  };

  const nameField = '//label[starts-with(normalize-space(.), "Twoje imię")]//input';
  const hosting = !link.includes('#');
  await device.open(link);
  await waitFor('//button');
  if (process.env.WYGLAD === 'stol') {
    await device.run(
      `localStorage.setItem('przeciek:wyglad', '{"style":"stol","mode":"system"}');
      setTimeout(() => location.reload(), 0);`,
    );
    await sleep(2_000);
    await waitFor('//button');
  }
  const browser = await device.run<string>('return navigator.userAgent');
  log(`otwarta gra, ${browser}`);
  if (hosting) await device.click(button('Gra na kilku urządzeniach'));
  await waitFor(nameField);
  await check('dołączanie');
  await device.photo('1-dolaczanie');
  await device.type(nameField, name);
  await device.photo('2-klawiatura');
  await device.click(button(hosting ? 'Załóż pokój' : 'Dołącz'));
  // Ostatnia osoba może trafić od razu do partii, bo gospodarz nie czeka.
  await waitFor('//body[not(.//form//input[@autocomplete="nickname"])]//button');
  const problem = '//*[@role="alert"]';
  if (await device.count(problem)) throw new Error(`${name}: ${await device.text(problem)}`);
  // Kod trafia do adresu dopiero, gdy serwer potwierdzi wejście.
  let room = '';
  for (const until = Date.now() + 20_000; !room.includes('#'); await sleep(250)) {
    if (Date.now() > until) throw new Error(`${name}: brak kodu pokoju w adresie`);
    room = await device.run<string>('return location.href');
  }
  log(`w pokoju ${room}`);
  if (hosting) {
    await device.click(button('Tryb gry: Przez internet'));
    await waitFor(button('Czas na ruch: 1:30'));
    onRoom?.(room);
    // Kto nie zdąży dojść, ten nie gra, ale pozostali nie czekają bez końca.
    const patience = Date.now() + wait * 60_000;
    let here = 1;
    while (here < players && Date.now() < patience) {
      await sleep(1_000);
      const now = await device.count('//section//li');
      if (now !== here) log(`w pokoju osób: ${now}`);
      here = now;
    }
    await device.photo('3-komplet');
    await device.click(button('Zaczynamy'));
  }
  await check('lobby');
  await device.photo('3-lobby');

  let last = '';
  let away = false;
  let photos = 4;
  while (Date.now() < end) {
    // Ekran może się zmienić w połowie ruchu, bo inni grają równocześnie. Wtedy patrzymy od nowa.
    try {
      const title = await device.text(TITLE);
      if (title !== last) {
        // Czekanie na pozostałych nie zjada czasu na samą partię.
        if (last === 'Pokój') end = Date.now() + minutes * 60_000;
        last = title;
        log(title);
        await check(title);
        await device.photo(`${photos++}-${title.replace(/[^\p{L}\d]+/gu, '-')}`);
      }
      if (/^(Wygrywa|Remis)/.test(title)) {
        await notebook('Skojarzenia rywali');
        return { name, browser, result: title, seen, problems };
      }
      if (await device.count(CLUES)) {
        const fields = await device.count(CLUES);
        for (let i = 1; i <= fields; i++) {
          await device.type(`(${CLUES})[${i}]`, `${name.toLowerCase()} ${seen.length} ${i}`);
          if (i === 1) await device.photo(`${photos++}-pisanie-skojarzen`);
        }
        await notebook('Nasze skojarzenia');
        const kept = await device.run<string>(
          `return [...document.querySelectorAll('input[aria-label^="Skojarzenie do numeru"]')].map((i) => i.value).join(' | ')`,
        );
        if (kept.split(' | ').some((clue) => !clue.trim()))
          problems.push(`dziennik skasował wpisane skojarzenia: ${kept}`);
        await device.click(button('Wyślij skojarzenia'));
      } else if (await device.count(TOPICS)) {
        const free = await device.count(button('Zatwierdź'));
        if (free) {
          for (let i = 1; i <= 4; i++) await device.type(`(${TOPICS})[${i}]`, `temat ${i}`);
          await device.click(button('Zatwierdź'));
        }
      } else if (await device.count(button('Zatwierdź typ'))) {
        for (const [i, n] of PICK.entries()) {
          const digit = button(`Skojarzenie ${i + 1}: ${n}`);
          if ((await device.attribute(digit, 'aria-pressed')) !== 'true') {
            await device.click(digit);
            await sleep(300 + Math.random() * 700);
          }
        }
        if ((await device.attribute(button('Zatwierdź typ'), 'disabled')) === null)
          await device.click(button('Zatwierdź typ'));
      } else if (await device.count(button('Dalej'))) {
        await sleep(5_000);
        if (await device.count(button('Dalej'))) await device.click(button('Dalej'));
      } else if (!away && !device.slow && /pisze skojarzenia|Skojarzenia wysłane/.test(title)) {
        away = true;
        problems.push(...(await lookAway(device)));
      }
    } catch (error) {
      console.log(`${name}: ponawiam, ${String(error).split('\n')[0]}`);
    }
    await sleep(400);
  }
  await device.photo('99-koniec-czasu').catch(() => {});
  problems.push(`partia nie skończyła się w ${minutes} min, ostatni ekran: ${last}`);
  return { name, browser, result: '', seen, problems };

  /** Zagląda do dziennika i sprawdza, że mieści się na ekranie. */
  async function notebook(side: string): Promise<void> {
    if (!(await device.count(button('Dziennik')))) return;
    await device.click(button('Dziennik'));
    await waitFor('//dialog[@open]', 5);
    const tab = `//dialog${button(side)}`;
    const visible = await device.run<boolean>(
      `return [...document.querySelectorAll('dialog button')].some((b) => b.textContent === '${side}' && b.offsetParent !== null)`,
    );
    if (visible) await device.click(tab);
    await sleep(300);
    const wide = await device.run<number>(
      "const d = document.querySelector('dialog'); return d.scrollWidth - d.clientWidth",
    );
    if (wide > 0) problems.push(`dziennik szerszy od ekranu o ${wide} px`);
    await device.photo(`${photos++}-dziennik`);
    await device.click(`//dialog${button('Zamknij')}`);
    await sleep(300);
    if (await device.count('//dialog')) problems.push('dziennik się nie zamknął');
  }
}
