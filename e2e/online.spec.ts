import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import {
  button,
  checkScreen,
  closePhones,
  createRoom,
  heard,
  joinByLink,
  listen,
  lost,
  type Phone,
  phone,
  title,
} from './telefony';

const NAMES = ['Ola', 'Jan', 'Ewa', 'Adam'] as const;
type Name = (typeof NAMES)[number];
type Phones = Record<Name, Phone>;
const TEAM = { Ola: 'drużyny A', Jan: 'drużyny B', Ewa: 'drużyny A', Adam: 'drużyny B' } as const;

const clueInputs = (page: Page) => page.getByRole('textbox', { name: /^Skojarzenie do numeru/ });
const chatLog = (page: Page) => page.getByRole('log', { name: 'Wiadomości' });
const ownTopics = async (page: Page, team: string) =>
  page
    .getByRole('region', { name: `Archiwum ${team}` })
    .locator('strong')
    .allInnerTexts();

/** Czworo graczy, każdy na swoim urządzeniu: Ola i Ewa kontra Jan i Adam. */
async function onlineGame(
  browser: Browser,
  settings: string[] = [],
  time = '1:30',
): Promise<Phones> {
  const list = await Promise.all(NAMES.map(() => phone(browser)));
  const phones = Object.fromEntries(NAMES.map((n, i) => [n, list[i]])) as Phones;
  const host = phones.Ola.page;
  const link = await createRoom(host, 'Ola');
  await button(host, 'Tryb gry: Przez internet').click();
  await expect(host.getByText('muszą być przynajmniej 2 osoby')).toBeVisible();
  // Czas na ruch wybiera się od razu w lobby.
  await expect(button(host, 'Czas na ruch: 1:30')).toHaveAttribute('aria-pressed', 'true');
  await button(host, `Czas na ruch: ${time}`).click();
  await expect(button(host, `Czas na ruch: ${time}`)).toHaveAttribute('aria-pressed', 'true');
  await button(host, 'Ustawienia gry').click();
  await expect(button(host, 'Liczenie punktów: Ręcznie')).toHaveCount(0);
  for (const name of settings) {
    await button(host, name).click();
    await expect(button(host, name)).toHaveAttribute('aria-pressed', 'true');
  }
  await checkScreen(host);
  await button(host, 'Gotowe').click();
  for (const name of ['Jan', 'Ewa', 'Adam'] as const) {
    await expect(button(host, 'Zaczynamy')).toBeDisabled();
    await joinByLink(phones[name].page, link, name);
    await expect(host.getByText(name, { exact: true })).toBeVisible();
  }
  await checkScreen(host);
  await button(host, 'Zaczynamy').click();
  for (const { page } of list) await expect(page.getByText('Runda 1')).toBeVisible();
  return phones;
}

/** Kto w danej redakcji pisze teraz skojarzenia. */
async function informerOf(phones: Phones, names: readonly Name[]): Promise<[Name, Name]> {
  for (const name of names) {
    await expect(title(phones[name].page)).toHaveText(/Teraz podpowiadasz|pisze skojarzenia/);
    if ((await title(phones[name].page).innerText()) === 'Teraz podpowiadasz')
      return [name, names.find((n) => n !== name) as Name];
  }
  throw new Error('Nikt nie podpowiada');
}

/** Wpisuje i wysyła skojarzenia, a zwraca układ odczytany z pól informatora. */
async function sendClues(page: Page, prefix: string): Promise<number[]> {
  const code: number[] = [];
  for (const [i, input] of (await clueInputs(page).all()).entries()) {
    code.push(Number((await input.getAttribute('aria-label'))?.at(-1)));
    await input.fill(`${prefix} ${i + 1}`);
  }
  await page.keyboard.press('Enter');
  await expect(clueInputs(page)).toHaveCount(0);
  return code;
}

async function guess(page: Page, code: readonly number[]): Promise<void> {
  for (const [i, n] of code.entries()) await button(page, `Skojarzenie ${i + 1}: ${n}`).click();
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(3);
  await checkScreen(page);
  await button(page, 'Zatwierdź typ').click();
}

async function say(page: Page, message: string): Promise<void> {
  await page.getByLabel('Napisz do drużyny').fill(message);
  await page.keyboard.press('Enter');
}

/** Otwiera dziennik i zwraca wiersze ze skojarzeniami: skojarzenie, nasz typ i prawdziwy numer. */
async function notebook(page: Page, side: 'Nasze skojarzenia' | 'Skojarzenia rywali') {
  await button(page, 'Dziennik').click();
  const book = page.getByRole('dialog', { name: 'Dziennik' });
  // Na telefonie widać jedną stronę naraz, a na szerokim ekranie obie.
  const tab = button(book, side);
  if (await tab.isVisible()) await tab.click();
  return book.getByRole('region', { name: side });
}
const closeNotebook = async (page: Page) => {
  await button(page.getByRole('dialog', { name: 'Dziennik' }), 'Zamknij').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
const cells = (side: Locator, clue: string) =>
  side.getByRole('row').filter({ hasText: clue }).getByRole('cell');

const wrong = (code: readonly number[]) => [...code].reverse();
const all = (phones: Phones) => NAMES.map((n) => phones[n]);

test.afterEach(closePhones);

test('cała partia przez internet: skojarzenia, czat, wpadka i przeciek', async ({ browser }) => {
  test.setTimeout(60_000);
  const phones = await onlineGame(browser, ['Trafienia do wygranej: 1']);
  const page = (name: Name) => phones[name].page;

  // Runda 1: obaj informatorzy piszą naraz, a reszta czeka i może rozmawiać.
  const [m1, m2] = await informerOf(phones, ['Ola', 'Ewa']);
  const [e1, e2] = await informerOf(phones, ['Jan', 'Adam']);
  await expect(title(page(m2))).toHaveText(`${m1} pisze skojarzenia`);
  await expect(clueInputs(page(m2))).toHaveCount(0);
  const topics = await ownTopics(page(m2), TEAM[m2]);
  expect(topics).toHaveLength(4);
  await expect(page(e1).getByText(topics[0] ?? '', { exact: true })).toHaveCount(0);

  await say(page(m2), 'Cześć, tu narada');
  await expect(chatLog(page(m1))).toContainText(`${m2} Cześć, tu narada`);
  await expect(page(m1).getByLabel('Napisz do drużyny')).toHaveCount(0);
  await expect(chatLog(page(e2))).toHaveCount(0);

  // Własny temat nie przejdzie jako skojarzenie.
  await clueInputs(page(m1))
    .first()
    .fill(topics[0] ?? '');
  await button(page(m1), 'Wyślij skojarzenia').click();
  await expect(page(m1).getByRole('alert')).toHaveText(
    'Skojarzeniem nie może być żadne z Waszych haseł.',
  );
  await clueInputs(page(m1)).first().fill('cokolwiek');
  await button(page(m1), 'Wyślij skojarzenia').click();
  await expect(page(m1).getByRole('alert')).toHaveText('Wpisz wszystkie trzy skojarzenia.');
  for (const name of NAMES) await checkScreen(page(name));

  const morning1 = await sendClues(page(m1), 'poranek');
  await expect(title(page(m1))).toHaveText('Skojarzenia wysłane');
  await expect(page(m2).getByText('poranek 1')).toHaveCount(0);
  // Skojarzenia informatora są w dzienniku od razu, a jego redakcja czeka na nie do końca pisania.
  await expect(cells(await notebook(page(m1), 'Nasze skojarzenia'), 'poranek 1')).toHaveText([
    'poranek 1',
    '–',
    String(morning1[0]),
  ]);
  await closeNotebook(page(m1));
  await expect((await notebook(page(m2), 'Nasze skojarzenia')).getByRole('row')).toHaveCount(0);
  await closeNotebook(page(m2));
  const evening1 = await sendClues(page(e1), 'wieczór');

  // W pierwszej rundzie rywale tylko czytają skojarzenia, a informator nie zdradza układu.
  await expect(title(page(m2))).toHaveText('Odgadnijcie swój układ');
  await expect(title(page(m1))).toHaveText('Drużyna odgaduje Twój układ');
  await expect(page(e2).getByText('poranek 1')).toBeVisible();
  await expect(button(page(e2), 'Zatwierdź typ')).toHaveCount(0);
  await expect(button(page(m1), 'Zatwierdź typ')).toHaveCount(0);
  await guess(page(m2), morning1);
  for (const { page: p } of all(phones)) {
    await expect(title(p)).toHaveText(`Układ drużyny A: ${morning1.join('-')}`);
    await expect(p.getByText('Drużyna A odgadła swój układ')).toBeVisible();
    await checkScreen(p);
  }
  // Po odsłonięciu informator znów może pisać.
  await say(page(m1), 'Dobra robota');
  await expect(chatLog(page(m2))).toContainText('Dobra robota');
  await button(page('Ola'), 'Dalej').click();
  await guess(page(e2), evening1);
  await expect(title(page('Ola'))).toHaveText(`Układ drużyny B: ${evening1.join('-')}`);
  await button(page('Ola'), 'Dalej').click();

  // Runda 2: podpowiada ktoś inny, a skojarzenia z pierwszej rundy są już w archiwum.
  for (const { page: p } of all(phones)) await expect(p.getByText('Runda 2')).toBeVisible();
  expect(await informerOf(phones, ['Ola', 'Ewa'])).toEqual([m2, m1]);
  expect(await informerOf(phones, ['Jan', 'Adam'])).toEqual([e2, e1]);
  // Kto pisze skojarzenia, może w każdej chwili zajrzeć do dziennika i nie traci tego, co wpisał.
  await clueInputs(page(e2)).first().fill('zaczęty');
  const rivals = await notebook(page(e2), 'Skojarzenia rywali');
  await expect(cells(rivals, 'poranek 1')).toHaveText(['poranek 1', '–', String(morning1[0])]);
  await expect(
    rivals
      .getByRole('region', { name: 'Archiwum drużyny A' })
      .getByRole('listitem')
      .nth((morning1[0] ?? 1) - 1),
  ).toContainText('poranek 1');
  await checkScreen(page(e2));
  await page(e2).keyboard.press('Escape');
  await expect(page(e2).getByRole('dialog')).toHaveCount(0);
  await expect(clueInputs(page(e2)).first()).toHaveValue('zaczęty');
  const ours = await notebook(page(e1), 'Nasze skojarzenia');
  await expect(cells(ours, 'wieczór 2')).toHaveText([
    'wieczór 2',
    String(evening1[1]),
    String(evening1[1]),
  ]);
  await closeNotebook(page(e1));
  await clueInputs(page(m2)).first().fill('poranek 1');
  await clueInputs(page(m2)).nth(1).fill('drugi');
  await clueInputs(page(m2)).nth(2).fill('trzeci');
  await button(page(m2), 'Wyślij skojarzenia').click();
  await expect(page(m2).getByRole('alert')).toContainText('tylko raz');
  const morning2 = await sendClues(page(m2), 'świt');
  const evening2 = await sendClues(page(e2), 'noc');

  // Poranna myli się co do siebie, a Wieczorna nie przechwytuje.
  await expect(title(page(e1))).toHaveText('Odgadnijcie układ drużyny A');
  await guess(page(m1), wrong(morning2));
  await expect(page(m1).getByText('Typ zatwierdzony.')).toBeVisible();
  // Przed odsłonięciem dziennik zna tylko nasz typ.
  const before = await notebook(page(m1), 'Nasze skojarzenia');
  await expect(cells(before, 'świt 1')).toHaveText(['świt 1', String(morning2[2]), '?']);
  await guess(page(e1), wrong(morning2));
  await expect(page(e2).getByText(/^Pomyłka drużyny A, typ/)).toBeVisible();
  await expect(page(e2).getByText(/^Drużyna B nie odgadła/)).toBeVisible();
  // Otwarty dziennik uzupełnia się sam.
  await expect(cells(before, 'świt 1')).toHaveText([
    'świt 1',
    String(morning2[2]),
    String(morning2[0]),
  ]);
  await expect(before.getByRole('row', { name: 'Runda 2' })).toContainText('− nasza pomyłka');
  await checkScreen(page(m1));
  await closeNotebook(page(m1));
  await button(page('Ola'), 'Dalej').click();

  // Typ widzi cała redakcja, a rywale nie. Zatwierdzić może też informator rywali.
  // Pod numerami rywali widać, co podali wcześniej, a stuknięty numer znów jest wolny.
  const taken = button(page(m1), `Skojarzenie 1: ${evening2[0]}`);
  const earlier = evening1.indexOf(evening2[0] ?? 0);
  await expect(taken).toHaveAccessibleDescription(
    earlier < 0 ? 'Hasło nieznane' : `wieczór ${earlier + 1}`,
  );
  await taken.click();
  await expect(button(page(m2), `Skojarzenie 1: ${evening2[0]}`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await taken.click();
  await expect(taken).toHaveAttribute('aria-pressed', 'false');
  // Druga osoba czeka na każdy ruch, bo w chwili zdjęcia skojarzenia położyłaby inne.
  await expect(button(page(m2), `Skojarzenie 1: ${evening2[0]}`)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await taken.click();
  await expect(button(page(m2), `Skojarzenie 1: ${evening2[0]}`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page(e1).getByRole('button', { pressed: true })).toHaveCount(0);
  for (const i of [1, 2]) await button(page(m2), `Skojarzenie ${i + 1}: ${evening2[i]}`).click();
  await button(page(m2), 'Zatwierdź typ').click();
  await guess(page(e1), evening2);
  await expect(page(e1).getByText('Trafienie dla drużyny A, trafiony typ')).toBeVisible();
  await button(page('Ola'), 'Dalej').click();

  for (const { page: p, errors } of all(phones)) {
    await expect(title(p)).toHaveText('Wygrywa drużyna A');
    for (const topic of topics) await expect(p.getByText(topic, { exact: true })).toBeVisible();
    await checkScreen(p);
    expect(errors).toEqual([]);
  }
  // Po partii w dzienniku rywali są też ich tematy.
  const after = await notebook(page('Jan'), 'Skojarzenia rywali');
  for (const topic of topics) await expect(after.getByText(topic, { exact: true })).toBeVisible();
  await expect(after.getByRole('row', { name: 'Runda 2' })).toContainText('− pomyłka rywali');
  await closeNotebook(page('Jan'));
  // Plus dostaje ten, kto przechwycił układ.
  await expect(
    (await notebook(page('Ola'), 'Skojarzenia rywali')).getByRole('row', { name: 'Runda 2' }),
  ).toContainText('+ nasze trafienie');
  await closeNotebook(page('Ola'));

  // Rewanż zaczyna się od nowych tematów i pustego czatu.
  await button(page('Ola'), 'Zagraj rewanż').click();
  await expect(page('Ewa').getByText('Runda 1')).toBeVisible();
  await expect(chatLog(page('Ewa'))).toHaveCount(0);
  expect((await ownTopics(page('Ola'), 'drużyny A')).some((t) => topics.includes(t))).toBe(false);
});

test('jedna pomyłka kończy partię, a wynik opisują zwykłe zdania', async ({ browser }) => {
  test.setTimeout(60_000);
  const phones = await onlineGame(browser, ['Pomyłki do przegranej: 1']);
  const page = (name: Name) => phones[name].page;
  const [m1, m2] = await informerOf(phones, ['Ola', 'Ewa']);
  const [e1, e2] = await informerOf(phones, ['Jan', 'Adam']);
  const morning = await sendClues(page(m1), 'cicho');
  const evening = await sendClues(page(e1), 'głośno');
  await expect(title(page(m1))).toHaveText('Drużyna odgaduje Twój układ');
  await guess(page(m2), wrong(morning));
  for (const { page: p } of all(phones)) {
    await expect(p.getByText(/^Pomyłka drużyny A, typ/)).toBeVisible();
    await expect(p.getByText('Swoi nie zrozumieli podpowiadającego.')).toBeVisible();
    await checkScreen(p);
  }
  const book = await notebook(page(m2), 'Nasze skojarzenia');
  await expect(book.getByRole('row', { name: 'Runda 1' })).toContainText('− nasza pomyłka');
  await closeNotebook(page(m2));
  await button(page('Ola'), 'Dalej').click();
  await guess(page(e2), evening);
  // W pierwszej rundzie rywale nie zgadują, więc ekran nie ocenia ich typu.
  await expect(page(e2).getByText('Swoi odgadli układ, a rywale nie typowali.')).toBeVisible();
  await button(page('Ola'), 'Dalej').click();
  for (const { page: p, errors } of all(phones)) {
    await expect(title(p)).toHaveText('Wygrywa drużyna B');
    await expect(p.getByText('Podpowiadali jasno dla swoich')).toBeVisible();
    await checkScreen(p);
    expect(errors).toEqual([]);
  }
});

test('dogrywka rozstrzyga remis po odgadnięciu tematów rywali', async ({ browser }) => {
  test.setTimeout(40_000);
  const phones = await onlineGame(browser, [
    'Trafienia do wygranej: 1',
    'Rywale zgadują od rundy: 1',
  ]);
  const page = (name: Name) => phones[name].page;
  const [m1, m2] = await informerOf(phones, ['Ola', 'Ewa']);
  const [e1, e2] = await informerOf(phones, ['Jan', 'Adam']);
  const topics = await ownTopics(page(m2), 'drużyny A');
  const morning = await sendClues(page(m1), 'poranek');
  const evening = await sendClues(page(e1), 'wieczór');
  for (const [code, own, rival] of [
    [morning, m2, e2],
    [evening, e2, m2],
  ] as const) {
    await guess(page(own), code);
    await guess(page(rival), code);
    await button(page('Ola'), 'Dalej').click();
  }

  // W dogrywce widać archiwum rywali i można się naradzić.
  await expect(title(page('Jan'))).toHaveText('Dogrywka: drużyna B');
  await expect(page('Jan').getByRole('region', { name: 'Archiwum drużyny A' })).toContainText(
    'poranek 1',
  );
  await expect(cells(await notebook(page('Jan'), 'Skojarzenia rywali'), 'poranek 1')).toHaveText([
    'poranek 1',
    String(morning[0]),
    String(morning[0]),
  ]);
  await closeNotebook(page('Jan'));
  await say(page('Jan'), 'Wpisuję');
  await expect(chatLog(page('Adam'))).toContainText('Jan Wpisuję');
  await checkScreen(page('Jan'));
  for (const [i, topic] of [...topics].reverse().entries())
    await page('Jan')
      .getByLabel(`Hasło ${i + 1}`)
      .fill(topic.toLowerCase());
  await button(page('Jan'), 'Zatwierdź').click();
  await expect(page('Adam').getByText('Odpowiedź wysłana.')).toBeVisible();
  await button(page('Ola'), 'Zatwierdź').click();
  for (const { page: p } of all(phones)) await expect(title(p)).toHaveText('Wygrywa drużyna B');
});

test('zegar odlicza, a gotowe skojarzenia wysyłają się same w ostatniej chwili', async ({
  browser,
}) => {
  const phones = await onlineGame(browser, [], '1:00');
  const [informer, partner] = await informerOf(phones, ['Ola', 'Ewa']);
  const { page } = phones[informer];
  const clock = page.getByRole('timer', { name: 'Pozostały czas' });
  await expect(clock).toHaveText(/^(1:00|0:5\d)$/);
  await expect(phones[partner].page.getByRole('timer')).toBeVisible();

  for (const [i, input] of (await clueInputs(page).all()).entries())
    await input.fill(`skojarzenie ${i}`);
  // Przesuwamy tylko zegar tego telefonu, bo serwer liczy czas po swojemu.
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 59_500;
  });
  await expect(title(page)).toHaveText('Skojarzenia wysłane');

  // Po odsłonięciu zegar od pierwszej klatki liczy nowe 15 sekund.
  const other = phones[partner].page;
  const [rival] = await informerOf(phones, ['Jan', 'Adam']);
  await sendClues(phones[rival].page, 'wieczór');
  await expect(title(other)).toHaveText('Odgadnijcie swój układ');
  await other.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      if (document.querySelector('h1')?.textContent?.startsWith('Układ drużyny A'))
        seen.push(document.querySelector('[role=timer]')?.textContent ?? '');
      requestAnimationFrame(look);
    };
    look();
  });
  await guess(other, [1, 2, 3]);
  await expect(title(other)).toHaveText(/^Układ drużyny A/);
  await expect(other.getByRole('timer')).toHaveText(/^0:1\d$/);
  const seen = await other.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.filter((time) => !/^0:1\d$/.test(time))).toEqual([]);
});

test('gracz po zerwaniu połączenia wraca do rundy razem z czatem', async ({ browser }) => {
  const phones = await onlineGame(browser, [], 'Bez limitu');
  await expect(phones.Ola.page.getByRole('timer')).toHaveCount(0);
  const [informer, partner] = await informerOf(phones, ['Jan', 'Adam']);
  const absent = phones[partner];
  await say(absent.page, 'Zaraz wracam');
  await expect(chatLog(phones[informer].page)).toContainText('Zaraz wracam');
  await absent.offline();
  await expect(lost(absent.page)).toBeVisible();
  // Bez połączenia wpisany tekst zostaje w polu.
  await say(absent.page, 'Już prawie');
  await expect(absent.page.getByLabel('Napisz do drużyny')).toHaveValue('Już prawie');

  const [m] = await informerOf(phones, ['Ola', 'Ewa']);
  await sendClues(phones[m].page, 'poranek');
  await sendClues(phones[informer].page, 'wieczór');
  absent.online();
  await expect(absent.page.getByText('poranek 1')).toBeVisible({ timeout: 10_000 });
  await absent.page.getByLabel('Napisz do drużyny').press('Enter');
  await expect(chatLog(phones[informer].page)).toContainText('Już prawie');
  await absent.page.reload();
  await expect(absent.page.getByText('poranek 1')).toBeVisible();
  await expect(chatLog(absent.page)).toContainText('Ty Zaraz wracam');
});

test('gospodarz zwalnia miejsce osoby, która zniknęła z lobby', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await expect(ola.page.getByText('Jan', { exact: true })).toBeVisible();
  await expect(button(ola.page, 'Zwolnij miejsce: Jan')).toHaveCount(0);
  await jan.offline();
  await button(ola.page, 'Zwolnij miejsce: Jan').click();
  await expect(ola.page.getByText('Jan', { exact: true })).toHaveCount(0);

  // Usunięta osoba dowiaduje się, że miejsca już nie ma, i może dołączyć od nowa.
  jan.online();
  await expect(jan.page.getByRole('alert')).toBeVisible({ timeout: 10_000 });
  await joinByLink(jan.page, link, 'Jan');
  await expect(ola.page.getByText('Jan', { exact: true })).toBeVisible();
});

test('gdy zniknie jedyna zgadująca osoba, gospodarz przerywa partię, wraca do niej i ją resetuje', async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const phones = await onlineGame(browser, [], 'Bez limitu');
  const [informer, partner] = await informerOf(phones, ['Jan', 'Adam']);
  const [m, guesser] = await informerOf(phones, ['Ola', 'Ewa']);
  const morning = await sendClues(phones[m].page, 'poranek');
  await sendClues(phones[informer].page, 'wieczór');
  await guess(phones[guesser].page, morning);
  const host = phones.Ola.page;
  await button(host, 'Dalej').click();
  await expect(title(phones[partner].page)).toHaveText('Odgadnijcie swój układ');

  // Powiadomienie odlicza ekran gospodarza, więc wystarczy przesunąć jego zegar.
  const skip = (ms: number) =>
    host.evaluate((by) => {
      const now = Date.now;
      Date.now = () => now() + by;
    }, ms);
  const notice = host.getByRole('alert', { name: 'Gra stoi w miejscu' });
  await phones[partner].offline();
  await expect(lost(phones[partner].page)).toBeVisible();
  await host.waitForTimeout(1_500);
  await skip(30_000);
  await host.waitForTimeout(1_500);
  await expect(notice).toHaveCount(0);
  await listen(host);
  await skip(20_000);
  // To najniższy ton sygnału „uwaga”. Na Stole wszystko brzmi niżej.
  const alert = test.info().project.name.startsWith('stol') ? 294 : 392;
  await expect.poll(() => heard(host)).toContain(alert);
  await expect(notice).toContainText(`Bez połączenia: ${partner}.`);
  await checkScreen(host);
  await expect(phones[informer].page.getByText('Gra stoi w miejscu')).toHaveCount(0);

  // „Poczekaj” chowa powiadomienie na dwie minuty.
  await button(notice, 'Poczekaj').click();
  await expect(notice).toHaveCount(0);
  await skip(121_000);
  await button(notice, 'Wróć do pokoju').click();
  const present = [host, phones.Ewa.page, phones[informer].page];
  for (const p of present) await expect(title(p)).toHaveText('Gra przerwana');
  await expect(button(host, 'Wróć do gry')).toBeDisabled();
  await expect(button(host, 'Przejdź tutaj')).toHaveCount(0);
  await expect(phones.Ewa.page.getByText('Dalej poprowadzi Ola.')).toBeVisible();
  for (const p of present) await checkScreen(p);

  // Zastępca wchodzi z zaproszenia na miejsce brakującej osoby i zgaduje za nią.
  const replacement = (await phone(browser)).page;
  await joinByLink(replacement, host.url(), 'Zosia');
  await expect(title(replacement)).toHaveText('Gra przerwana');
  await button(host, 'Wróć do gry').click();
  await expect(title(replacement)).toHaveText('Odgadnijcie swój układ');
  await expect(replacement.getByText('wieczór 1').filter({ visible: true }).first()).toBeVisible();
  await replacement.reload();
  await expect(title(replacement)).toHaveText('Odgadnijcie swój układ');

  // Kto wrócił, widzi tę samą rundę. Gdy znikną obie osoby, da się zacząć od nowa.
  phones[partner].online();
  await expect(title(phones[partner].page)).toHaveText('Odgadnijcie swój układ', {
    timeout: 10_000,
  });
  await phones[partner].offline();
  await replacement.context().close();
  // Każdy nowy widok poprawia przesunięty zegar, więc najpierw czekamy na wieść o zniknięciu.
  await host.waitForTimeout(1_500);
  await skip(50_000);
  await button(notice, 'Wróć do pokoju').click();
  await button(host, 'Zresetuj grę').click();
  const ask = host.getByRole('dialog', { name: 'Zresetować grę?' });
  await checkScreen(host);
  await button(ask, 'Anuluj').click();
  await expect(title(host)).toHaveText('Gra przerwana');
  await button(host, 'Zresetuj grę').click();
  await button(ask, 'Zresetuj').click();
  for (const p of present) await expect(title(p)).toHaveText('Pokój');
  await expect(button(host, 'Ustawienia gry')).toBeVisible();
});

test('mały czat pokazuje ostatnią wiadomość i otwiera rozmowę w oknie', async ({ browser }) => {
  const phones = await onlineGame(browser);
  const [informer, partner] = await informerOf(phones, ['Ola', 'Ewa']);
  const [rival] = await informerOf(phones, ['Jan', 'Adam']);
  const { page, errors } = phones[partner];
  await button(page, 'Zmień wygląd').click();
  await button(page, 'Czat: Mały').click();
  await checkScreen(page);
  await button(page.getByRole('dialog'), 'Zamknij').click();
  // Wybór dotyczy tylko tego urządzenia i zostaje po odświeżeniu.
  await expect(page.getByRole('region', { name: 'Czat drużyny' })).toHaveCount(0);
  await expect(phones[informer].page.getByRole('region', { name: 'Czat drużyny' })).toBeVisible();
  await button(page, /^Otwórz czat/).click();
  await say(page, 'Jestem na Discordzie');
  await expect(chatLog(phones[informer].page)).toContainText('Jestem na Discordzie');
  await checkScreen(page);
  await button(page.getByRole('dialog'), 'Zamknij').click();
  await expect(button(page, 'Otwórz czat. Ty: Jestem na Discordzie')).toBeVisible();
  await checkScreen(page);

  // Po skojarzeniach podpowiadający nadal nie pisze, ale rozmowa zostaje na miejscu.
  await sendClues(phones[informer].page, 'jasno');
  await sendClues(phones[rival].page, 'ciemno');
  await expect(button(page, /^Otwórz czat/)).toBeVisible();
  await checkScreen(page);
  expect(errors).toEqual([]);
});
