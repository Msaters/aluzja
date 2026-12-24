# Projekt gry: zasady, motyw i ekrany

## Nazwa i motyw

Nazwa robocza to **Przeciek**. Dwie konkurencyjne redakcje przygotowują jutrzejsze wydanie. Informator podpowiada swojej redakcji, które tematy idą na pierwszą stronę, a rywale próbują wyłapać przeciek.

Motyw prasowy odróżnia grę od Decrypto, bo nie ma w nim szyfrantów, szpiegów ani starych komputerów.

| Element gry                | Nazwa w Przecieku              |
| -------------------------- | ------------------------------ |
| Drużyna                    | Redakcja (Poranna i Wieczorna) |
| Tajne słowo                | Temat                          |
| Osoba podająca skojarzenia | Informator                     |
| Skojarzenie                | Trop                           |
| Trzycyfrowy kod            | Układ strony, np. 4-2-1        |
| Odgadnięcie układu rywali  | Przeciek                       |
| Błąd we własnej redakcji   | Wpadka                         |

Słowa z tej tabeli to domyślny motyw. Przed grą gospodarz albo osoba zakładająca partię na jednym urządzeniu może wybrać inny. Motyw obowiązuje cały pokój, żeby wszyscy mówili tak samo. Zmienia nazwy drużyn i ich znaki, nazwy roli, plusa i minusa oraz opisy sytuacji. Temat, trop, układ i zasady są wszędzie te same. Własna nazwa drużyny ma pierwszeństwo przed nazwą z motywu.

| Motyw            | Drużyny                       | Podpowiada | Plus      | Minus      |
| ---------------- | ----------------------------- | ---------- | --------- | ---------- |
| Przeciek         | Redakcje: Poranna i Wieczorna | Informator | Przeciek  | Wpadka     |
| Trzy po trzy     | Ekipy: Trele i Morele         | Gawędziarz | Olśnienie | Gafa       |
| Cynk             | Pracownie: Miedź i Kobalt     | Laborant   | Cynk      | Niewypał   |
| Podsłuch         | Stacje: Szepty i Echa         | Nadawca    | Podsłuch  | Zakłócenie |
| Zmowa            | Szajki: Lisy i Kruki          | Herszt     | Donos     | Wsypa      |
| Na cztery wiatry | Załogi: Halny i Bryza         | Sternik    | Podmuch   | Mielizna   |
| Gołębnik         | Gromady: Sroki i Gołębie      | Posłaniec  | List      | Zguba      |
| Drugie dno       | Siatki: Walizki i Parasole    | Przemytnik | Rewizja   | Konfiskata |

Wszystkie słowa motywów są w pliku `apps/web/src/themes.ts`.

Pobieżne wyszukiwanie nie pokazało gry o tej nazwie. Przed publikacją trzeba jeszcze sprawdzić rejestry znaków towarowych i sklepy z aplikacjami.

## Zasady gry

Wygrywa redakcja, która pierwsza zdobędzie 2 przecieki. Redakcja, która zaliczy 2 wpadki, przegrywa. Obie liczby można zmienić w ustawieniach przed startem, od 1 do 5. Tam też wybiera się, czy rywale zgadują od drugiej rundy (domyślnie), czy strzelają już w pierwszej.

### Przygotowanie

- Gra od 4 do 8 osób w dwóch redakcjach, po co najmniej 2 osoby w każdej.
- Drużyny mogą nadać sobie własne nazwy, do 20 znaków. W pokoju robi to w lobby każda osoba z drużyny, a na jednym urządzeniu wpisuje się je w ustawieniach.
- Każda redakcja dostaje 4 tematy ponumerowane od 1 do 4. Widzi je tylko ona, przez całą grę.

### Runda

1. W każdej redakcji kolejna osoba zostaje informatorem i dostaje losowy układ: trzy różne cyfry od 1 do 4.
2. Obaj informatorzy jednocześnie piszą po trzy tropy, po jednym do każdej cyfry układu, w tej samej kolejności.
3. Gra pokazuje wszystkim tropy Redakcji Porannej. Jej członkowie, bez informatora, ustalają układ. Od drugiej rundy rywale równolegle typują ten sam układ.
4. Gra odsłania prawdziwy układ. Błąd własnej redakcji to wpadka, a trafienie rywali to przeciek.
5. Kroki 3 i 4 powtarzają się dla Redakcji Wieczornej.
6. Tropy trafiają do archiwum pod właściwe numery. Archiwum obu redakcji widzą wszyscy, przez internet także w dzienniku.

### Tropy

- Trop odnosi się do znaczenia tematu, a nie do jego pisowni, liczby liter ani brzmienia.
- Liczy się każde znaczenie tematu, więc do „zamka” pasuje i księżniczka, i kurtka.
- Trop nie może być żadnym z własnych tematów, zawierać słowa z tematu, być jego tłumaczeniem ani podpowiedzią cyfry.
- Tego samego tropu nie wolno użyć dwa razy w jednej grze.
- Gra sama blokuje powtórki i własne tematy. Resztę oceniają gracze.

### Koniec gry

- Wynik sprawdzamy dopiero po rozliczeniu obu redakcji w rundzie. Gra trwa najwyżej 8 rund.
- Gdy obie redakcje spełnią warunek końca naraz, jedna ma komplet przecieków i wpadek albo minie 8 rund, liczą się punkty: +1 za przeciek, −1 za wpadkę.
- Przy remisie każda redakcja zgaduje 4 tematy rywali. Więcej trafień wygrywa, a równa liczba oznacza remis.

### Czas i rozłączenia

- Domyślnie jest 90 sekund na tropy i 90 sekund na typowanie. Gospodarz może zmienić limit albo go wyłączyć.
- Brak tropu po czasie to puste pole. Brak typu własnej redakcji to wpadka, a brak typu rywali nic nie kosztuje.
- Rozłączony gracz wraca na swoje miejsce. Jeśli informatora nie ma dłużej niż 30 sekund, zastępuje go następna osoba z nowym układem.

Mechanikę porównano z [instrukcją Decrypto](https://www.scorpionmasque.com/sites/scorpionmasque.com/files/decrypto_en_rules_20sep2019.pdf). Limity czasu i obsługa rozłączeń to propozycje tego projektu.

## Tryb przez internet

Każda osoba gra na swoim urządzeniu, a obowiązują zasady opisane wyżej. Punkty zawsze liczy aplikacja.

1. Gospodarz zakłada pokój i w lobby zmienia tryb gry na „Przez internet”. Potrzebne są co najmniej 2 osoby w każdej redakcji.
2. Informator pisze tropy przy swoich tematach. Gotowe trzy tropy wysyłają się same, gdy kończy się czas.
3. Typ redakcji jest wspólny: zaznaczenia widzą wszyscy typujący, a zatwierdzić może każda z tych osób.
4. Po odsłonięciu układu dalej przechodzi gospodarz albo zegar po 15 sekundach.
5. Redakcja naradza się na czacie, którego rywale nie widzą. Informator czyta, ale nie pisze, dopóki jego układ jest tajny.
6. Gdy gospodarza nie ma dłużej niż 2 minuty, jego rolę przejmuje inna obecna osoba.

### Dziennik

Przycisk „Dziennik” działa w każdej chwili rundy, w dogrywce i po grze. Zapisuje się sam, jak papierowa karta.

- Są w nim dwie strony: nasze tropy i tropy rywali. Każdy trop ma obok nasz typ i prawdziwy numer.
- Tropy informatora trafiają do jego dziennika od razu po wysłaniu, a reszta widzi je, gdy zaczyna się odgadywanie.
- Aplikacja stawia przy rundzie plus za przeciek i minus za wpadkę. Błędne cyfry w naszym typie są przekreślone.
- Pod rundami jest archiwum: wszystkie tropy podane dotąd do każdego numeru.

W trybie na żywo i na jednym urządzeniu dziennika nie ma, bo tam gracze zapisują tropy na kartkach.

## Tryb na żywo

Tryb na żywo jest dla osób siedzących razem: aplikacja losuje, a gra toczy się na głos i na kartkach. Wystarczy jeden telefon na redakcję, ale każdy może dołączyć własnym.

1. Aplikacja losuje po 4 tematy i pokazuje je tylko właściwej redakcji.
2. Zaczyna Redakcja Poranna. Aplikacja losuje układ dla jej informatora i pokazuje go tylko jemu, po przytrzymaniu przycisku.
3. Informator mówi tropy na głos, a pozostali notują i rozmawiają.
4. Układ odgadują obie redakcje. Rywale dołączają od drugiej rundy, gdy znają już wcześniejsze tropy.
5. Informator mówi na głos prawdziwy układ, a punkty liczy się w sposób wybrany w ustawieniach.
6. Dopiero wtedy losuje Redakcja Wieczorna i kroki 2–5 się powtarzają. Tura obu redakcji to jedna runda.

Zasady wygranej są te same co w trybie online. Nie ma pisania tropów ani czatu, a limit czasu jest domyślnie wyłączony.

### Liczenie punktów na żywo

- **Ręcznie:** redakcje ustalają wynik w rozmowie, a w aplikacji zaznaczają tylko przeciek albo wpadkę, od razu na ekranie tury. Tak jest domyślnie.
- **Automatycznie:** każda redakcja osobno wpisuje swój typ, a potem aplikacja odsłania układ i przyznaje punkty. Typów rywali do tego czasu nie widać.
- **Bez punktów:** aplikacja tylko losuje i pilnuje kolejki. Punkty liczą gracze i sami kończą partię.

Ustawienia można zmienić także w trakcie partii, a zdobyte punkty zostają.

### Jedno urządzenie

Cała grupa może grać na jednym telefonie, tablecie lub laptopie, do którego gracze podchodzą po kolei.

1. Najpierw podchodzi Redakcja Poranna i sprawdza swoje 4 tematy, potem robi to Wieczorna.
2. W swojej turze podchodzi informator redakcji i ogląda wylosowany układ. Domyślnie widzi same numery, a w ustawieniach można dodać obok nich tematy. Informator rywali podchodzi dopiero po rozliczeniu tej tury.
3. Sekret widać wyłącznie podczas przytrzymania przycisku. Między osobami ekran jest zasłonięty i mówi, kto ma podejść.
4. W trakcie rundy redakcja może jeszcze raz podejrzeć swoje tematy.
5. Przy automatycznym liczeniu urządzenie bierze najpierw redakcja rywali, a po niej własna. Każda wpisuje i zatwierdza typ, zanim odda urządzenie.
6. Po rozliczeniu układu tura przechodzi na drugą redakcję.

### Kilka urządzeń

1. Jedna osoba zakłada pokój i wysyła zaproszenie. Pozostali wpisują tylko imię, a potem można zmienić redakcję.
2. Ustawienia zmienia i partię zaczyna gospodarz, czyli osoba, która założyła pokój.
3. Tematy redakcji i układ informatora widać tylko na właściwych telefonach, po przytrzymaniu przycisku.
4. W swojej turze jedna osoba z redakcji wybiera „Ja podpowiadam”. Tylko ona widzi układ i tylko ona kończy turę.
5. Gdy ktoś przejmie rolę informatora, losuje się nowy układ, bo poprzedni ktoś już widział.
6. Telefon po zerwaniu połączenia albo odświeżeniu strony sam wraca na swoje miejsce.

## Ekrany i przebieg rozgrywki

Pełna partia mieści się w siedmiu ekranach, pokazanych na [szkicach](https://claude.ai/artifact/7qZCHogWndJepTbQh1vjQ5).

1. **Start:** imię, założenie pokoju albo wpisanie kodu.
2. **Lobby:** kod pokoju, link do wysłania, skład redakcji i limit czasu.
3. **Tropy:** informator widzi układ i pisze trzy tropy.
4. **Typowanie:** redakcja wybiera cyfry, mając pod ręką swoje tematy i archiwum.
5. **Odsłonięcie:** prawdziwy układ, oba typy i wynik.
6. **Przechwytywanie:** typowanie układu rywali, naszkicowane w widoku na komputer.
7. **Koniec gry:** wynik, tajne tematy obu redakcji i rewanż.

Redakcja naradza się na wewnętrznym czacie. Informator nie może w nim pisać, dopóki jego układ jest tajny.

## Hasła

Przed grą wybiera się jedną albo kilka paczek. Domyślna jest Klasyczna. Jedna partia zużywa 8 haseł, a zużyte nie wracają w tym samym pokoju, dopóki starcza nowych.

| Paczka             | Hasła | Co w niej jest                                   |
| ------------------ | ----- | ------------------------------------------------ |
| Klasyczna          | 288   | Zwykłe rzeczowniki, po 24 w 12 kategoriach       |
| Nowe wątki         | 126   | Hasła wieloznaczne, bogate w skojarzenia i sceny |
| Polska             | 48    | Miejsca, jedzenie, zwyczaje i rzeczy kultowe     |
| Postacie i miejsca | 48    | Bohaterowie, historia, mity, film i świat        |
| Dwa słowa          | 48    | Utarte zwroty, na przykład „czarna owca”         |
| Dla zaawansowanych | 48    | Same pojęcia, na przykład „ironia”               |

Wszystkie hasła są w `data/hasla.csv` i powstały na potrzeby tej gry. Losowanie pilnuje trzech rzeczy:

- **Kategorie:** w jednej redakcji każde hasło jest z innej.
- **Bliźniaki:** hasła ze wspólnym oznaczeniem w ostatniej kolumnie, na przykład „zima” i „sanki”, nie trafiają do jednej redakcji.
- **Rodzaje:** każda redakcja dostaje od jednego do trzech haseł wieloznacznych. Ta reguła działa, gdy w wybranych paczkach jest ich od 25% do 75%. Przy mniejszym udziale te same hasła wracałyby w każdej partii.

Po partii gracze mogą oznaczyć hasła jako fajne albo słabe. Serwer zapisuje same liczby głosów, bez informacji, kto głosował. Wyniki są pod adresem [/api/ratings](https://przeciek.przeciek.workers.dev/api/ratings), od najsłabszych.

## Założenia techniczne i decyzje

Jeden serwer prowadzi pokoje dla wszystkich platform i sam pilnuje zasad. Do gracza trafiają tylko te dane, które wolno mu zobaczyć.

Strona internetowa działa też jako aplikacja: można ją zainstalować na Androidzie, iPhonie i Windowsie bez sklepów. Konta graczy nie są potrzebne: wystarczy imię i kod pokoju.

Ustalone 24 grudnia 2026:

- Nazwa Przeciek zostaje.
- Gra jest po polsku.
- Aplikacja mobilna działa na Androidzie i iPhonie.
- Na start gra jest darmowa.
- Wygląd jest minimalistyczny: spokojne tło, stonowane kolory i jeden mocny przycisk na ekran.
- Gra ma dwa style: domyślny **Skupienie** (jeden duży trop i cztery kolorowe pola) i **Stół** (karty na suknie i w ręce). Każdy jest jasny i ciemny, domyślnie tak jak system.
- Styl wybiera się przed grą, w ustawieniach albo w lobby, i można go zmienić w trakcie. Wybór dotyczy tylko własnego ekranu i zostaje na urządzeniu.
