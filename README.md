# Aluzja

Drużynowa gra słowna po polsku dla 4–8 osób. Dwie drużyny podpowiadają swoim, o które tajne hasła chodzi, i próbują rozszyfrować aluzje rywali.

Gra ma dwa tryby: **online** oraz **na żywo**, w którym aplikacja głównie losuje, a ludzie grają na głos i na kartkach.

- [Zasady gry](docs/ZASADY.md)
- [Plan budowy](docs/PLAN-PRZEGLADARKA.md)
- [Pytania do rozstrzygnięcia](docs/PYTANIA.md)

## Uruchomienie

Potrzebny jest Node.js 22.19 lub nowszy.

```sh
npm ci
npm run dev
```

Strona i serwer działają pod jednym adresem, który wypisze terminal (zwykle `http://localhost:5173`).

Można grać na trzy sposoby:

- **Na jednym urządzeniu:** gracze podchodzą po kolei po hasła i układy, a partia zapisuje się w przeglądarce.
- **Na żywo na kilku telefonach:** jedna osoba zakłada pokój, a pozostali dołączają kodem albo linkiem.
- **Przez internet:** ten sam pokój, ale skojarzenia i narady są w aplikacji. Tryb wybiera gospodarz w lobby.

### Próba na kilku telefonach

1. Podłącz komputer i telefony do tej samej sieci Wi-Fi.
2. Uruchom `npm run dev:lan`. Jeśli zapora systemu Windows zapyta o dostęp, zezwól na sieć prywatną.
3. Na telefonach otwórz adres, który terminal wypisze przy słowie `Network`, na przykład `http://192.168.1.20:5173`.

Na jednym komputerze wystarczą dwa okna przeglądarki, każde z innym imieniem.

### Instalacja jak aplikacja

Na stronie startowej jest „Zainstaluj na tym urządzeniu”. Aluzja dostaje wtedy ikonę i własne okno, a gra na jednym urządzeniu działa bez internetu. Okienko instalacji otwiera się po jednym kliknięciu w Chrome, Edge i Brave. Android i starsze wersje pozwalają na to czasem dopiero po około 30 sekundach na stronie, więc do tego czasu przycisk pokazuje instrukcję. iPhone zawsze wymaga menu „Udostępnij”. Gdy gra jest już zainstalowana, w Chrome i Edge przycisk otwiera jej okno, a w Brave i na Androidzie mówi, gdzie jest ikona. Przeglądarka rozpoznaje to po pełnym adresie w `related_applications` w `manifest.webmanifest`, więc przy zmianie adresu trzeba zmienić go także tam. Zajmuje się tym `apps/web/src/sw.js`, który istnieje tylko w zbudowanej grze: `npm run build`, a potem `npm run preview -w @przeciek/web`.

### Dźwięki

Gra nie ma plików z dźwiękami. Nuty są w `apps/web/src/sound/synth.ts` i przeglądarka gra je sama, także bez internetu. Skupienie i Stół mają osobne zestawy: te same melodie, ale na Stole drewniane i z szelestem kart. O tym, co słychać po ruchu w grze, decyduje `cues.ts`. Bierze pod uwagę tylko to, co i tak widać na ekranie, żeby dźwięk nie zdradził rywalom, czy typ jest dobry. Przyciski stukają same: zwykły głośniej, pomocniczy z `data-sound="menu"` ciszej, a z `data-sound="own"` wcale, bo gra coś własnego. W pokoju na żywo wspólne dźwięki gra tylko urządzenie gospodarza, żeby telefony na stole się nie dublowały.

### Próba na emulatorach

W zakładce Actions na GitHubie jest zadanie „Urządzenia”. Podajesz link do pokoju, a dołączają do niego i grają do końca: Chrome na emulatorze Androida, Safari na symulatorze iPhone'a i na Macu oraz Edge i Firefox na Windowsie. Zdjęcia ekranów i raport są potem w wynikach zadania.

Pokój trzeba założyć wcześniej, ustawić w nim „Przez internet” i zacząć partię, gdy wszyscy dojdą. Może to zrobić człowiek na własnym telefonie albo ten sam program:

```sh
PLAYERS=6 node e2e/urzadzenia/graj.ts https://gra.aluzja.workers.dev/ chrome
```

Sam link do gry, bez kodu pokoju, wystarczy przy wyborze „iphone”. Wtedy iPhone i trzy Chrome'y zakładają własny pokój na jednej maszynie.

GitHub daje co miesiąc 12 USD na maszyny za darmo. Próba na Androidzie albo Windowsie zużywa z tego około 0,05 USD, a na iPhonie około 1 USD, dlatego nic nie uruchamia się samo. Zadanie „Urządzenia” jest teraz wyłączone. Włącza się je w Actions → Urządzenia → Enable workflow.

Próby są wstrzymane od 24 grudnia 2026, najpierw kończymy wygląd gry. Na czym stanęło:

- Ostatnia sprawdzona wersja to `57fa874`. Android, Edge i Firefox rozegrały w niej całą partię. Safari na Macu grało tylko w starszym wyglądzie.
- iPhone otwiera grę z zaproszenia, ale nie dokończył partii, bo symulator na darmowym Macu jest za wolny na stukanie i pisanie. Lżejsze sterowanie jest już w `e2e/urzadzenia/safari.ts`, tylko nie zdążyło się sprawdzić.
- Maszyna `macos-26-intel` dostaje się od razu, ale symulator wstaje na niej około 7 minut. Na `macos-26` wstaje szybciej, za to na maszynę można nie doczekać się w 15 minut.
- Program szuka przycisków po napisach, więc po zmianie tekstów w grze trzeba poprawić `e2e/urzadzenia/gracz.ts`.

### Testy na GitHubie

Pull request sprawdza styl kodu, typy i testy, a potem gra pełne partie w Chromium. Zmiana na `main` powtarza to bez partii. WebKit (silnik iPhone'a) i Firefoksa uruchamia się ręcznie przed większym wydaniem: Actions → CI → Run workflow. Dzięki temu jedna zmiana zużywa około 0,04 USD z darmowej puli, a nie 0,15 USD.

### Adres w internecie

Gra działa pod adresem [gra.aluzja.workers.dev](https://gra.aluzja.workers.dev), na darmowym planie [Cloudflare](https://dash.cloudflare.com). Każda zmiana na gałęzi `main` sama tam trafia, bo repo jest połączone z kontem (Workers & Pages → Create application → GitHub). Ustawienia projektu:

| Pole           | Wartość                           |
| -------------- | --------------------------------- |
| Nazwa projektu | `gra`                             |
| Build command  | `npm run build`                   |
| Deploy command | `npm run deploy -w @przeciek/web` |
| Root directory | puste                             |

Testy w przeglądarce umieją też sprawdzić wgraną grę: `GAME_URL=https://… npm run test:e2e`. Adres `/api/health` podaje commit, z którego zbudowano działającą wersję.

Bez łączenia repo można wgrać grę z własnego komputera: `npx wrangler login`, a potem `npm run deploy`.

### Polecenia

| Polecenie           | Co robi                                                                            |
| ------------------- | ---------------------------------------------------------------------------------- |
| `npm test`          | Testy                                                                              |
| `npm run test:e2e`  | Całe partie przeklikane w przeglądarce; najpierw `npx playwright install chromium` |
| `npm run typecheck` | Sprawdzenie typów                                                                  |
| `npm run lint`      | Sprawdzenie stylu; `npm run format` poprawia                                       |
| `npm run build`     | Budowa strony i serwera                                                            |

Do zmiany zależności używaj npm 11 (`npx npm@11 install`). npm 10 przerywa ich wyliczanie błędem `edgesOut`, ale `npm ci` działa w nim poprawnie.

## Układ kodu

Gra nazywała się wcześniej Przeciek. Ta nazwa została w nazwach paczek i w zapisie w przeglądarce.

| Folder              | Zawartość                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `packages/engine`   | Zasady gry jako czyste funkcje: `reduce` zmienia stan, `viewFor` buduje widok gracza bez cudzych sekretów |
| `packages/protocol` | Komunikaty między graczem a serwerem, ich sprawdzanie i kody pokoi                                        |
| `apps/web`          | Strona (React)                                                                                            |
| `apps/server`       | Serwer (Cloudflare Worker, jeden Durable Object na pokój)                                                 |
| `data/hasla.csv`    | 606 haseł w sześciu paczkach                                                                              |
