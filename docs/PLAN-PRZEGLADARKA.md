# Aluzja: plan budowy wersji przeglądarkowej

Stan na 24 grudnia 2026.

Cel: 4–8 osób wchodzi z telefonu lub komputera na stronę, dołącza do jednego pokoju kodem i rozgrywa pełną partię po polsku. Gra ma dwa tryby: **online**, w którym wszystko dzieje się w aplikacji, i **na żywo**, w którym ludzie siedzą razem z kartkami, a aplikacja głównie losuje. Aplikacje na Androida, iPhone'a i Windows powstaną później z tego samego kodu i będą łączyć się z tym samym serwerem.

**Poza zakresem tego etapu:** aplikacje do sklepów, konta graczy, płatności, publiczne lobby z obcymi, wersja angielska i ostateczny wygląd. Obecne szkice ekranów służą jako wygląd roboczy.

## 1. Stack

| Warstwa       | Wybór                                               | Dlaczego                                                                                        |
| ------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Język         | TypeScript 7.1                                      | Jeden język na stronie, serwerze i w zasadach gry                                               |
| Strona        | React 19.3, Vite 8.4                                | Szybka praca lokalna; gotowy kod da się potem zapakować w aplikacje                             |
| Style         | CSS Modules i zmienne CSS                           | Kolory, odstępy i czcionka w jednym pliku, więc ostateczny wygląd wymienimy bez ruszania logiki |
| Komunikacja   | WebSocket, komunikaty JSON sprawdzane przez Zod 4.6 | Zmiany widać u wszystkich od razu, a błędne dane odpadają na wejściu                            |
| Serwer        | Cloudflare Workers i Durable Objects                | Jeden obiekt na jeden pokój, z własnym stanem i zegarem                                         |
| Zapis stanu   | SQLite wbudowany w Durable Object                   | Partia przetrwa restart serwera; osobna baza nie jest potrzebna                                 |
| Testy         | Vitest 4.1, Playwright 1.66                         | Zasady testowane bez przeglądarki, pełna partia w kilku przeglądarkach naraz                    |
| Jakość kodu   | Biome 2.6                                           | Formatowanie i lint w jednym narzędziu                                                          |
| Automatyzacja | GitHub Actions                                      | Testy w pull requestach                                                                         |

Trzy wybory wersji są celowe:

- **Vitest 4.1, a nie najnowszy 5.1.** Narzędzie Cloudflare do testów (`@cloudflare/vitest-plugin` 1.13) obsługuje już obie wersje, więc można przejść na nowszą, gdy będzie potrzebna.
- **Wtyczka Cloudflare do Vite w wersji 1.72**, bo wersja 2 używa innego formatu konfiguracji niż narzędzie do testów.
- **Biome zamiast ESLint**, bo `typescript-eslint` nie obsługuje jeszcze TypeScriptu 7.

### Dlaczego Cloudflare

| Opcja                                  | Zalety                                                                                                                      | Wady                                                                                                                                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Durable Objects (wybór)** | Model „jeden pokój, jeden obiekt” pasuje do gry; nieaktywny pokój nie zużywa limitu czasu; strona i serwer w jednym miejscu | Kod serwera częściowo zależy od Cloudflare                                                                                                                                                  |
| Node.js i `ws` na Render               | Zwykły serwer, łatwy do przeniesienia                                                                                       | Darmowa usługa [zasypia po 15 minutach bez ruchu](https://render.com/changelog/free-web-services-now-remain-active-while-receiving-websocket-messages); stan partii trzeba zapisywać osobno |
| Własny VPS                             | Pełna kontrola                                                                                                              | Stały koszt i samodzielna administracja                                                                                                                                                     |

Zależność od Cloudflare ograniczamy tak, że zasady gry leżą w osobnym pakiecie, który nic nie wie o serwerze.

### Koszt

Na start 0 zł. [Darmowy plan](https://developers.cloudflare.com/durable-objects/platform/pricing/) daje dziennie 100 000 żądań, 13 000 GB-s pracy i 100 000 zapisanych wierszy. Pliki strony są [bezpłatne i bez limitu](https://developers.cloudflare.com/workers/platform/pricing/).

Najciaśniejszy będzie limit zapisów. Przy około 200 zapisach na partię wystarczy na mniej więcej 500 partii dziennie. To szacunek, który sprawdzimy w etapie 8. Po przekroczeniu limitu gra przestaje działać do północy UTC, a płatny plan kosztuje od 5 USD miesięcznie.

## 2. Architektura

```text
przeciek/
├── packages/
│   ├── engine/      zasady gry: czyste funkcje, bez sieci i zegara
│   └── protocol/    komunikaty i ich schematy (Zod)
├── apps/
│   ├── web/         React: ekrany i połączenie z serwerem
│   └── server/      Worker i Durable Object „Room”
├── data/hasla.csv   288 haseł w 12 kategoriach
├── e2e/             testy pełnej partii (Playwright)
└── docs/            zasady i ten plan
```

Trzy zasady, których trzymamy się wszędzie:

1. **Decyduje serwer.** Przeglądarka wysyła tylko zamiar, np. „zatwierdzam 4-2-1”. Serwer sprawdza, czy wolno, i zmienia stan.
2. **Tajne dane nie opuszczają serwera.** Funkcja `viewFor(stan, gracz)` buduje osobny widok dla każdego. Haseł rywali ani cudzego układu nie ma nawet w danych, które można podejrzeć w przeglądarce.
3. **Silnik jest przewidywalny.** `reduce(stan, akcja)` dostaje losowość i czas z zewnątrz, więc każdą sytuację da się odtworzyć w teście.

### Przebieg partii online

| Faza                                 | Kto działa                                                      | Przejście dalej                                              |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------ |
| `lobby`                              | Wszyscy wybierają drużynę                                       | Gospodarz startuje; w każdej drużynie są co najmniej 2 osoby |
| `clues`                              | Obaj podpowiadający piszą skojarzenia                           | Oba zestawy wysłane albo koniec czasu                        |
| `guess` (Drużyna A, potem Drużyna B) | Drużyna typuje swój układ, a od 2. rundy rywale go przechwytują | Oba typy zatwierdzone albo koniec czasu                      |
| `reveal`                             | Wszyscy widzą układ i wynik                                     | Gospodarz klika „Dalej” albo mija 15 sekund                  |
| `tiebreak`                           | Każda drużyna zgaduje hasła rywali                              | Tylko przy remisie punktowym                                 |
| `finished`                           | Wynik i odsłonięte hasła                                        | Rewanż albo powrót do lobby                                  |

### Tryb na żywo

Gospodarz wybiera go w lobby. Wystarczy jeden telefon na drużynę, ale każdy może dołączyć własnym.

| Krok       | Co robi aplikacja                                                                                                              | Co robią ludzie                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Start      | Losuje po 4 hasła i pokazuje je tylko właściwej drużynie                                                                       | Zapisują je albo zaglądają do telefonu                                                        |
| Tura       | Losuje układ jednej drużyny, np. 4-2-1; widzi go tylko osoba, która zgłosi się jako podpowiadający, po przytrzymaniu przycisku | Podpowiadający mówi skojarzenia na głos, reszta notuje i rozmawia                             |
| Zgadywanie | Przy automatycznym liczeniu przyjmuje typ od każdej drużyny osobno, a potem odsłania układ i przyznaje punkty                  | Obie drużyny ustalają odpowiedź między sobą; rywale dopiero od 2. rundy                       |
| Wynik      | Przy ręcznym liczeniu niczego nie odsłania i czeka na zaznaczenie                                                              | Podpowiadający mówi prawdziwy układ, a trafienie albo pomyłkę zaznacza się jednym dotknięciem |
| Zmiana     | Dopiero teraz losuje układ drugiej drużyny, a po jej turze zaczyna nową rundę                                                  | Zamieniają się rolami                                                                         |
| Koniec     | Pilnuje ustawionej liczby trafień i pomyłek oraz 8 rund, potem odsłania hasła                                                  | Mogą zagrać rewanż                                                                            |

W tym trybie nie ma pisania skojarzeń ani czatu, a limit czasu jest domyślnie wyłączony. Losowanie, liczenie wyniku i ukrywanie sekretów to ten sam kod co w trybie online.

#### Jedno urządzenie dla wszystkich

Na starcie można wybrać grę na jednym telefonie, tablecie lub laptopie. Leży na środku, a gracze podchodzą do niego po kolei. Nie trzeba zakładać pokoju, podawać imion ani mieć internetu po otwarciu strony.

| Krok            | Co widać na urządzeniu                                                                                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ustawienia      | Przed startem i w trakcie partii: sposób liczenia punktów, ile trafień wygrywa i ile pomyłek przegrywa, od 1 do 5, domyślnie po 2, od której rundy zgadują rywale i czy podpowiadający widzi tylko numery |
| Losowanie haseł | „Podchodzi drużyna A”. Hasła widać tylko podczas przytrzymania przycisku. Potem ekran zasłania się i zaprasza Drużynę B                                                                                   |
| Początek tury   | „Podchodzi podpowiadający drużyny A”. Przytrzymuje przycisk, zapamiętuje swój układ, np. 4-2-1, i zasłania ekran                                                                                          |
| Rozmowa         | Ekran wspólny: numer rundy, punkty, przyciski do ponownego podejrzenia haseł i układu oraz ustawienia                                                                                                     |
| Wynik           | Na tym samym ekranie zaznacza się pomyłkę i trafienie. Tylko przy automatycznym liczeniu aplikacja odsłania układ i porównuje z nim typy. Potem taka sama tura Drużyny B                                  |

Trzy zabezpieczenia przed podejrzeniem:

- Między osobami zawsze jest ekran zasłaniający, który mówi, kto ma podejść.
- Sekret znika po puszczeniu przycisku oraz gdy strona traci fokus lub gaśnie ekran.
- Podpowiadający może wrócić do swojego układu aż do końca tury, ale najpierw musi potwierdzić, z której jest drużyny.

Partia zapisuje się w przeglądarce, więc przypadkowe odświeżenie strony jej nie kasuje.

### Komunikaty

| Kierunek       | Komunikaty                                                                                                                                                                                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gracz → serwer | `join`, `resume` (powrót z tokenem), `switchTeam`, `setMode`, `setTimer`, `setRules`, `start`, `submitClues`, `select`, `confirm`, `chat`, `next`, `guessTopics`, `rematch`, `toLobby`, `leave`, a w trybie na żywo także `claimInformer`, `reveal`, `mark` i `finish`, a dla gospodarza w lobby `remove` |
| Serwer → gracz | `joined` (token gracza), `view` (cały widok gracza i zegar serwera), `chat`, `error`                                                                                                                                                                                                                      |

Serwer po każdej zmianie wysyła cały widok zamiast samych różnic. Widok jest mały, a powrót po zerwaniu połączenia działa wtedy tak samo jak zwykła aktualizacja.

## 3. Etapy

### Etap 0. Szkielet projektu

- [x] Monorepo na npm workspaces, TypeScript, Biome
- [x] Pusta strona i serwer uruchamiane jednym poleceniem `npm run dev`
- [x] GitHub Actions: typy, lint i testy

**Gotowe, gdy** świeżo pobrany kod rusza po `npm install` i `npm run dev`, a testy na GitHubie są zielone.

### Etap 1. Silnik zasad

- [x] Losowanie haseł (różne kategorie w drużynie) i układów
- [x] Sprawdzanie skojarzeń: puste, powtórzone, równe własnemu hasłu
- [x] Rozliczanie pomyłek i trafień, brak przechwytywania w 1. rundzie
- [x] Koniec gry, limit 8 rund, punkty i dogrywka
- [x] Tryb na żywo: losowanie, typy nieobowiązkowe, ręczne dopisywanie i cofanie wyniku
- [x] `viewFor` z testem, że żaden widok nie zawiera cudzych sekretów

**Gotowe, gdy** testy pokrywają każdą regułę z opisu zasad, a tysiące losowych partii kończą się bez błędu.

### Etap 2. Tryb na żywo na jednym urządzeniu: pierwsza grywalna wersja

- [x] Wspólne elementy: przycisk, karta, wybór cyfry, wynik, odsłanianie przez przytrzymanie
- [x] Start z wyborem „Jedno urządzenie”
- [x] Podchodzenie po hasła: Drużyna A, potem Drużyna B
- [x] Pełna tura Drużyny A, a dopiero po niej tura Drużyny B
- [x] Ustawienia przed grą i w jej trakcie: sposób liczenia punktów, ile trafień wygrywa, ile pomyłek przegrywa, od której rundy zgadują rywale i co widzi podpowiadający
- [x] Ekran wspólny z zaznaczaniem wyniku, dogrywka i rewanż
- [x] Zapis partii w przeglądarce i działanie bez internetu po otwarciu strony
- [x] Ekran nie gaśnie w trakcie partii, jeśli przeglądarka na to pozwala

**Gotowe, gdy** grupa z jednym telefonem i kartkami rozegra całą partię bez podejrzenia cudzych sekretów.

Ta wersja idzie pierwsza, bo nie potrzebuje serwera ani konta Cloudflare, a sprawdza w praktyce hasła i losowanie.

### Etap 3. Serwer pokoju

- [x] Tworzenie pokoju i dołączanie kodem
- [x] Durable Object z zapisem stanu po każdej akcji
- [x] Limity czasu na alarmach Durable Object
- [x] Token gracza i powrót na swoje miejsce
- [x] Sprawdzanie komunikatów, limity długości i częstotliwości
- [x] Usuwanie pokoju po 24 godzinach bez ruchu

**Gotowe, gdy** test rozgrywa partię przez prawdziwe połączenia WebSocket, także z rozłączeniem i restartem obiektu w trakcie.

### Etap 4. Tryb na żywo na kilku telefonach

- [x] Lobby z kodem, linkiem do wysłania, podziałem na drużyny i ustawieniami
- [x] Token zapamiętany w przeglądarce i samoczynny powrót do pokoju
- [x] Hasła drużyny i układ podpowiadającego na własnych telefonach
- [x] Trzy sposoby liczenia punktów i kolejna runda
- [ ] Próba na prawdziwych telefonach

**Gotowe, gdy** dwie drużyny z dwoma telefonami i kartkami rozegrają całą partię.

### Etap 5. Ekrany trybu online

- [x] Wybór trybu i limitu czasu w lobby
- [x] Skojarzenia, typowanie, przechwytywanie i odsłonięcie
- [x] Narada drużyny (czat), dogrywka i koniec gry
- [x] „Zasady w skrócie” na stronie startowej, przy dołączaniu i w lobby
- [x] Własne nazwy drużyn we wszystkich trybach
- [x] Dziennik jak na papierowej karcie: skojarzenia obu drużyn, nasz typ, prawdziwy numer oraz plusy i minusy
- [x] Teksty w jednym pliku, żeby później łatwo dodać angielski

**Gotowe, gdy** całą partię da się rozegrać ręcznie na telefonie i komputerze.

### Etap 6. Odporność

- [x] Ponowne łączenie z widocznym stanem połączenia
- [x] Zastępstwo za podpowiadającego nieobecnego ponad 30 sekund
- [x] Przekazanie roli gospodarza, gdy wyjdzie z pokoju albo nie ma go 2 minuty
- [x] Zwalnianie w lobby miejsca osoby, która zniknęła

**Gotowe, gdy** partia przetrwa odświeżenie strony, wygaszenie telefonu i wyjście gospodarza.

### Etap 7. Testy całości

- [x] Playwright: pełna partia na jednym urządzeniu oraz w obu trybach sieciowych, w 4 przeglądarkach naraz, w Chromium, Firefoksie i WebKicie
- [x] Automatyczna kontrola kontrastu i dostępności na każdym ekranie, wysyłanie z klawiatury
- [x] Szerokości od 360 px do dużego monitora, na szerokim ekranie dwie kolumny
- [x] Całe partie na emulatorze Androida, w Safari na Macu oraz w Edge i Firefoksie na Windowsie
- [ ] Cała partia w Safari na symulatorze iPhone'a
- [ ] Próba z prawdziwym czytnikiem ekranu

**Gotowe, gdy** testy przechodzą na GitHubie i nie ma znanych błędów blokujących grę.

### Etap 7a. Strona instalowana jak aplikacja

- [x] Ikona, nazwa i osobne okno na Androidzie, iPhonie i Windowsie, za darmo i bez sklepów
- [x] Gra na jednym urządzeniu działa bez internetu po pierwszym otwarciu strony
- [x] Instalacja ze strony startowej, a tam, gdzie przeglądarka na to nie pozwala, instrukcja krok po kroku
- [ ] Próba instalacji na prawdziwych urządzeniach

**Gotowe, gdy** gra zainstalowana na telefonie i na Windowsie dołącza do tego samego pokoju.

Aplikacja jest przypisana do adresu strony, więc po każdej zmianie adresu trzeba ją zainstalować od nowa.

### Etap 8. Wersja testowa w internecie

- [x] Wdrożenie na darmowy adres `workers.dev`, z samoczynnym wgrywaniem zmian z gałęzi `main`
- [ ] Partia próbna ze znajomymi na różnych urządzeniach
- [ ] Pomiar zużycia limitów na partię w panelu Cloudflare; ostrożny szacunek z [limitów darmowego planu](https://developers.cloudflare.com/durable-objects/platform/pricing/) to ponad 30 partii po 45 minut dziennie
- [ ] Poprawki trudnych haseł i limitów czasu

**Gotowe, gdy** co najmniej jedna prawdziwa partia 4–8 osób skończy się bez pomocy z naszej strony.

Etapy idą po kolei, tylko wdrożenie z etapu 8 zrobiliśmy wcześniej, żeby sprawdzać grę na prawdziwych telefonach. Wersję z etapu 2 można wypróbować od razu, bez czekania na serwer i tryb online.

## 4. Ryzyka

| Ryzyko                                         | Co robimy                                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Podejrzenie haseł przez narzędzia przeglądarki | Osobne widoki po stronie serwera i test na wycieki                                       |
| Zerwane połączenia na telefonach               | Zapis stanu, automatyczny powrót, zastępstwo podpowiadającego                            |
| Zgadywanie kodów pokojów                       | Losowe kody z dużą liczbą kombinacji i limit prób                                        |
| Podobieństwo do Decrypto                       | Własna nazwa, motyw, hasła, teksty i grafika; przed zarabianiem konsultacja z prawnikiem |
| Wyczerpanie darmowego limitu                   | Pomiar w etapie 8 i jasny komunikat dla graczy                                           |

## 5. Co będzie potrzebne od Ciebie

- **Konto Cloudflare:** założone i połączone z repo. Ma zostać na darmowym planie, bez karty.
- **Przed aplikacją na iPhone'a:** dostęp do komputera z macOS albo budowanie w chmurze, bo [narzędzia Apple działają tylko na macOS](https://v2.tauri.app/start/prerequisites/).

## 6. Ustalone reguły

Potwierdzone 24 grudnia 2026:

1. **Typ drużyny:** wszyscy typujący widzą wspólny wybór na żywo, a zatwierdzić może każdy z nich.
2. **Podpowiadający a przechwytywanie:** może pomagać w przechwytywaniu układu rywali, ale nie pisze na czacie, dopóki jego własny układ jest tajny.
3. **Kod pokoju:** 6 losowych znaków bez mylących się par, takich jak O i 0.
4. **Tryb na żywo:** aplikacja losuje hasła i układy, a skojarzenia i narady odbywają się na głos i na kartce.
5. **Jedno urządzenie:** w trybie na żywo cała grupa może grać na jednym telefonie, do którego gracze podchodzą po kolei po hasła i układy.
6. **Kolejność na żywo:** najpierw cała tura jednej drużyny z odgadywaniem i wynikiem, a dopiero potem losuje druga.
7. **Koniec gry:** liczbę trafień do wygranej i pomyłek do przegranej ustawia się w grze, domyślnie po 2. Wynik sprawdza się po turach obu drużyn.
8. **Zgadywanie rywali:** w ustawieniach wybiera się, czy zaczynają od drugiej rundy (domyślnie), czy od pierwszej.
9. **Widok podpowiadającego:** na jednym urządzeniu widzi domyślnie same numery, a hasła obok nich można włączyć w ustawieniach.
10. **Liczenie punktów na żywo:** ręcznie (domyślnie), automatycznie albo bez punktów. Układ odsłania się tylko przy automatycznym, bo w pozostałych podpowiadający podaje go na głos.
11. **Tajność typów:** drużyna nie widzi typu rywali aż do odsłonięcia układu.
12. **Ustawienia w trakcie partii:** na żywo można je zmienić w każdej chwili, a zdobyte punkty zostają. Na kilku telefonach robi to gospodarz.
