/**
 * Dołącza podanymi urządzeniami do pokoju i gra nimi do końca partii. Na przykład:
 *   node e2e/urzadzenia/graj.ts https://adres-gry/#KOD edge firefox:Ola
 * Z BEZ_PARTII=1 sprawdza tylko przytrzymanie przycisku z sekretem.
 * Z adresem bez kodu pierwsze urządzenie zakłada pokój i czeka na PLAYERS osób, najwyżej WAIT minut.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { type Device, holdSecret, lookAway, play, type Report } from './gracz.ts';

const NAMES: Record<string, string> = {
  android: 'Android',
  iphone: 'iPhone',
  mac: 'Mac',
  edge: 'Edge',
  firefox: 'Firefox',
  chrome: 'Chrome',
};

async function connect(kind: string, photos: string): Promise<Device> {
  if (kind === 'iphone' || kind === 'mac')
    return (await import('./safari.ts')).safari(kind, photos);
  const { android, desktop } = await import('./playwright.ts');
  return kind === 'android' ? android(photos) : desktop(kind, photos);
}

const [link = '', ...kinds] = process.argv.slice(2);
const kindOf = (player: string) => player.split(':')[0] as string;
if (!link || kinds.length === 0 || kinds.some((player) => !NAMES[kindOf(player)])) {
  console.error(`Podaj link do pokoju i urządzenia: ${Object.keys(NAMES).join(', ')}`);
  process.exit(2);
}
const minutes = Number(process.env.MINUTES ?? 12);
const players = Number(process.env.PLAYERS ?? kinds.length);
let onRoom: (link: string) => void = () => {};
/** Pozostali czekają na link, gdy pokój zakłada dopiero pierwsze urządzenie. */
const room = link.includes('#') ? link : new Promise<string>((resolve) => (onRoom = resolve));

interface Seat {
  readonly name: string;
  readonly device?: Device;
  readonly failed?: Report;
}
const failed = (name: string, error: unknown): Report => ({
  name,
  browser: '',
  result: '',
  seen: [],
  problems: [`${error} ${error instanceof Error ? (error.cause ?? '') : ''}`.trim()],
});
// Po kolei, bo symulator iPhone'a potrzebuje całej maszyny dla siebie.
const seats: Seat[] = [];
for (const player of kinds) {
  const kind = kindOf(player);
  const name = player.split(':')[1] ?? (NAMES[kind] as string);
  const photos = `zdjecia/${name}`;
  mkdirSync(photos, { recursive: true });
  try {
    seats.push({ name, device: await connect(kind, photos) });
  } catch (error) {
    seats.push({ name, failed: failed(name, error) });
    // Własny pokój bez kompletu nie ruszy, więc nie ma na co czekać.
    if (!link.includes('#')) break;
  }
}
const complete = link.includes('#') || seats.every((seat) => seat.device);
const reports = await Promise.all(
  seats.map(async ({ name, device, failed: report }, i): Promise<Report> => {
    try {
      if (report || !device) return report ?? failed(name, 'brak urządzenia');
      if (!complete) return failed(name, 'partia odwołana, bo zabrakło urządzenia');
      // Przed partią, bo po powrocie z innej aplikacji Android nie podaje już miejsca przycisku.
      const holding = () => holdSecret(device, link).catch((error) => [`${error}`]);
      const problems = device.slow ? [] : await holding();
      if (process.env.BEZ_PARTII) {
        return { name, browser: '', result: 'tylko przycisk z sekretem', seen: [], problems };
      }
      const played = await play(device, {
        link: i === 0 ? link : await room,
        name,
        minutes,
        players,
        wait: Number(process.env.WAIT ?? 10),
        onRoom,
      });
      played.problems.push(...problems);
      if (device.slow) played.problems.push(...(await lookAway(device)), ...(await holding()));
      return played;
    } catch (error) {
      return failed(name, error);
    } finally {
      await device?.close().catch(() => {});
    }
  }),
);
writeFileSync(`zdjecia/raport-${kindOf(kinds[0] ?? '')}.json`, JSON.stringify(reports, null, 2));
for (const { name, result, problems } of reports)
  console.log(
    `${name}: ${result || 'bez końca partii'}${problems.map((p) => `\n  - ${p}`).join('')}`,
  );
process.exit(reports.some((r) => r.problems.length > 0) ? 1 : 0);
