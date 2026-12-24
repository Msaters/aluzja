# Projekt gry: zasady, słowa i ekrany

## Nazwa i słowa

Gra nazywa się **Aluzja**. Dwie drużyny podpowiadają swoim, a rywale słuchają: skojarzenie ma być jasne dla swoich i niejasne dla przeciwników.

Gra mówi zwykłymi słowami, bez przebrania i bez fabuły.

| Element gry                | Nazwa w grze             |
| -------------------------- | ------------------------ |
| Drużyna                    | Drużyna A i Drużyna B    |
| Tajne słowo                | Hasło                    |
| Osoba podająca skojarzenia | Podpowiadający           |
| Podpowiedź do numeru       | Skojarzenie              |
| Trzycyfrowy kod            | Układ, na przykład 4-2-1 |
| Odgadnięcie układu rywali  | Trafienie                |
| Błąd we własnej drużynie   | Pomyłka                  |

Tak jest domyślnie. Dla chętnych jest osiem motywów, schowanych w „Opcjach” na stronie startowej. Wybór zapisuje się na urządzeniu i działa w nowych partiach. Na żywo każde urządzenie ma swój motyw, a przez internet cały pokój widzi motyw gospodarza, żeby wszyscy mówili tak samo. Zmienia nazwy drużyn i ich znaki, nazwy roli, plusa i minusa oraz opisy sytuacji. Hasło, skojarzenie, układ i zasady są wszędzie te same. Własna nazwa drużyny ma pierwszeństwo przed nazwą z motywu.

| Motyw            | Drużyny                       | Podpowiada     | Plus      | Minus      |
| ---------------- | ----------------------------- | -------------- | --------- | ---------- |
| Bez motywu       | Drużyna A i Drużyna B         | Podpowiadający | Trafienie | Pomyłka    |
| Przeciek         | Redakcje: Poranna i Wieczorna | Informator     | Przeciek  | Wpadka     |
| Trzy po trzy     | Ekipy: Trele i Morele         | Gawędziarz     | Olśnienie | Gafa       |
| Cynk             | Pracownie: Miedź i Kobalt     | Laborant       | Cynk      | Niewypał   |
| Podsłuch         | Stacje: Szepty i Echa         | Nadawca        | Podsłuch  | Zakłócenie |
| Zmowa            | Szajki: Lisy i Kruki          | Herszt         | Donos     | Wsypa      |
| Na cztery wiatry | Załogi: Halny i Bryza         | Sternik        | Podmuch   | Mielizna   |
| Gołębnik         | Gromady: Sroki i Gołębie      | Posłaniec      | List      | Zguba      |
| Drugie dno       | Siatki: Walizki i Parasole    | Przemytnik     | Rewizja   | Konfiskata |

Wszystkie słowa motywów są w pliku `apps/web/src/themes.ts`.

Stan nazwy na 24 grudnia 2026: w polskim App Store nie ma aplikacji „Aluzja”, a wyszukiwarka nie pokazała gry o tej nazwie. Domena `aluzja.app` była wolna, a `aluzja.pl` i `aluzja.com` są zajęte. Przed publikacją w sklepach trzeba jeszcze sprawdzić Google Play i rejestry znaków towarowych.

## Zasady gry

Wygrywa drużyna, która pierwsza zdobędzie 2 trafienia. Drużyna, która zaliczy 2 pomyłki, przegrywa. Obie liczby można zmienić w ustawieniach przed startem, od 1 do 5. Tam też wybiera się, czy rywale zgadują od drugiej rundy (domyślnie), czy strzelają już w pierwszej.

### Przygotowanie

- Gra od 4 do 8 osób w dwóch drużynach, po co najmniej 2 osoby w każdej.
- Drużyny mogą nadać sobie własne nazwy, do 20 znaków. W pokoju robi to w lobby każda osoba z drużyny, a na jednym urządzeniu wpisuje się je w ustawieniach.
- Każda drużyna dostaje 4 hasła ponumerowane od 1 do 4. Widzi je tylko ona, przez całą grę.

### Runda

1. W każdej drużynie kolejna osoba zostaje podpowiadającym i dostaje losowy układ: trzy różne cyfry od 1 do 4.
2. Obaj podpowiadający jednocześnie piszą po trzy skojarzenia, po jednym do każdej cyfry układu, w tej samej kolejności.
3. Gra pokazuje wszystkim skojarzenia Drużyny A. Jej członkowie, bez podpowiadającego, ustalają układ. Od drugiej rundy rywale równolegle typują ten sam układ.
4. Gra odsłania prawdziwy układ. Błąd własnej drużyny to pomyłka, a odgadnięcie go przez rywali to trafienie.
5. Kroki 3 i 4 powtarzają się dla Drużyny B.
6. Skojarzenia trafiają do archiwum pod właściwe numery. Archiwum obu drużyn widzą wszyscy, przez internet także w dzienniku.

### Skojarzenia

- Skojarzenie odnosi się do znaczenia hasła, a nie do jego pisowni, liczby liter ani brzmienia.
- Liczy się każde znaczenie hasła, więc do „zamka” pasuje i księżniczka, i kurtka.
- Skojarzeniem nie może być żadne z własnych haseł. Nie może ono też zawierać słowa z hasła, być jego tłumaczeniem ani podpowiedzią cyfry.
- Tego samego skojarzenia nie wolno użyć dwa razy w jednej grze.
- Gra sama blokuje powtórki i własne hasła. Resztę oceniają gracze.

### Koniec gry

- Wynik sprawdzamy dopiero po rozliczeniu obu drużyn w rundzie. Gra trwa najwyżej 8 rund.
- Gdy obie drużyny spełnią warunek końca naraz, jedna ma komplet trafień i pomyłek albo minie 8 rund, liczą się punkty: +1 za trafienie, −1 za pomyłkę.
- Przy remisie każda drużyna zgaduje 4 hasła rywali. Kto odgadnie więcej, wygrywa, a równa liczba oznacza remis.

### Czas i rozłączenia

- Domyślnie jest 90 sekund na skojarzenia i 90 sekund na typowanie. Gospodarz może zmienić limit albo go wyłączyć.
- Brak skojarzenia po czasie to puste pole. Brak typu własnej drużyny to pomyłka, a brak typu rywali nic nie kosztuje.
- Rozłączony gracz wraca na swoje miejsce. Jeśli podpowiadającego nie ma dłużej niż 30 sekund, zastępuje go następna osoba z nowym układem.
- Gdy w grze przez internet nie rusza się nikt z tych, na których czeka partia, gospodarz dostaje powiadomienie i może wrócić z wszystkimi do pokoju. Dzieje się to po 45 sekundach bez połączenia, a gdy wszyscy są połączeni i nie ma limitu czasu, po 5 minutach bez ruchu i rozmowy na czacie.
- W pokoju gospodarz wraca do przerwanej partii w tym samym miejscu, z pełnym czasem na ruch, albo ją resetuje. Za brakującą osobę może dołączyć ktoś nowy. Kto już grał, nie zmieni drużyny, bo zna jej hasła. Po resecie drużyny i ustawienia znów można zmieniać, a hasła są nowe.
- Gdy zniknie gospodarz, po 2 minutach jego rolę, razem z powiadomieniem, przejmuje inna obecna osoba.

Mechanikę porównano z [instrukcją Decrypto](https://www.scorpionmasque.com/sites/scorpionmasque.com/files/decrypto_en_rules_20sep2019.pdf). Limity czasu i obsługa rozłączeń to propozycje tego projektu.

## Tryb przez internet

Każda osoba gra na swoim urządzeniu, a obowiązują zasady opisane wyżej. Punkty zawsze liczy aplikacja.

1. Gospodarz zakłada pokój i w lobby zmienia tryb gry na „Przez internet”. Potrzebne są co najmniej 2 osoby w każdej drużynie.
2. Podpowiadający pisze skojarzenia przy swoich hasłach. Gotowe trzy skojarzenia wysyłają się same, gdy kończy się czas.
3. Typ drużyny jest wspólny: zaznaczenia widzą wszyscy typujący, a zatwierdzić może każda z tych osób.
4. Po odsłonięciu układu dalej przechodzi gospodarz albo zegar po 15 sekundach.
5. Drużyna naradza się na czacie, którego rywale nie widzą. Podpowiadający czyta, ale nie pisze, dopóki jego układ jest tajny.
6. Gdy gospodarza nie ma dłużej niż 2 minuty, jego rolę przejmuje inna obecna osoba.

### Dziennik

Przycisk „Dziennik” działa w każdej chwili rundy, w dogrywce i po grze. Zapisuje się sam, jak papierowa karta.

- Są w nim dwie strony: nasze skojarzenia i skojarzenia rywali. Każde skojarzenie ma obok nasz typ i prawdziwy numer.
- Skojarzenia podpowiadającego trafiają do jego dziennika od razu po wysłaniu, a reszta widzi je, gdy zaczyna się odgadywanie.
- Aplikacja stawia przy rundzie plus za trafienie i minus za pomyłkę. Błędne cyfry w naszym typie są przekreślone.
- Pod rundami jest archiwum: wszystkie skojarzenia podane dotąd do każdego numeru.

W trybie na żywo i na jednym urządzeniu dziennika nie ma, bo tam gracze zapisują skojarzenia na kartkach.

## Tryb na żywo

Tryb na żywo jest dla osób siedzących razem: aplikacja losuje, a gra toczy się na głos i na kartkach. Wystarczy jeden telefon na drużynę, ale każdy może dołączyć własnym.

1. Aplikacja losuje po 4 hasła i pokazuje je tylko właściwej drużynie.
2. Zaczyna Drużyna A. Aplikacja losuje układ dla jej podpowiadającego i pokazuje go tylko jemu, po przytrzymaniu przycisku albo kliknięciu „Odsłoń na dłużej”.
3. Podpowiadający mówi skojarzenia na głos, a pozostali notują i rozmawiają.
4. Układ odgadują obie drużyny. Rywale dołączają od drugiej rundy, gdy znają już wcześniejsze skojarzenia.
5. Podpowiadający mówi na głos prawdziwy układ, a punkty liczy się w sposób wybrany w ustawieniach.
6. Dopiero wtedy losuje Drużyna B i kroki 2–5 się powtarzają. Tura obu drużyn to jedna runda.

Zasady wygranej są te same co w trybie online. Nie ma pisania skojarzeń ani czatu, a limit czasu jest domyślnie wyłączony.

### Liczenie punktów na żywo

- **Ręcznie:** drużyny ustalają wynik w rozmowie, a w aplikacji zaznaczają tylko trafienie albo pomyłkę, od razu na ekranie tury. Tak jest domyślnie.
- **Automatycznie:** każda drużyna osobno wpisuje swój typ, a potem aplikacja odsłania układ i przyznaje punkty. Punkt daje tylko typ zgodny z układem na każdym miejscu. Typów rywali do odsłonięcia nie widać. Ekran pokazuje sam wynik, a pomyłkę we wpisywaniu da się naprawić po wybraniu „Popraw wynik”.
- **Bez punktów:** aplikacja tylko losuje i pilnuje kolejki. Punkty liczą gracze i sami kończą partię.

Ustawienia można zmienić także w trakcie partii, a zdobyte punkty zostają.

### Jedno urządzenie

Cała grupa może grać na jednym telefonie, tablecie lub laptopie, do którego gracze podchodzą po kolei.

1. Najpierw podchodzi Drużyna A i sprawdza swoje 4 hasła, potem robi to Drużyna B.
2. W swojej turze podchodzi podpowiadający drużyny i ogląda wylosowany układ. Domyślnie widzi same numery, a w ustawieniach można dodać obok nich hasła. Podpowiadający rywali podchodzi dopiero po rozliczeniu tej tury.
3. Sekret widać podczas przytrzymania przycisku albo po kliknięciu „Odsłoń na dłużej”, do następnego kliknięcia. Zasłania się też sam po wyjściu z karty lub aplikacji. Między osobami ekran jest zasłonięty i mówi, kto ma podejść.
4. W trakcie rundy drużyna może jeszcze raz podejrzeć swoje hasła.
5. Przy automatycznym liczeniu urządzenie bierze najpierw drużyna rywali, a po niej własna. Każda wpisuje i zatwierdza typ, zanim odda urządzenie.
6. Po rozliczeniu układu tura przechodzi na drugą drużynę.

### Kilka urządzeń

1. Jedna osoba zakłada pokój i wysyła zaproszenie. Pozostali wpisują tylko imię, a potem można zmienić drużynę.
2. Ustawienia zmienia i partię zaczyna gospodarz, czyli osoba, która założyła pokój.
3. Hasła drużyny i układ podpowiadającego widać tylko na właściwych telefonach, po przytrzymaniu przycisku.
4. W swojej turze jedna osoba z drużyny wybiera „Ja podpowiadam”. Tylko ona widzi układ i tylko ona kończy turę.
5. Gdy ktoś przejmie rolę podpowiadającego, losuje się nowy układ, bo poprzedni ktoś już widział.
6. Telefon po zerwaniu połączenia albo odświeżeniu strony sam wraca na swoje miejsce.

## Ekrany i przebieg rozgrywki

Pełna partia mieści się w siedmiu ekranach, pokazanych na [szkicach](https://claude.ai/artifact/7qZCHogWndJepTbQh1vjQ5).

1. **Start:** imię, założenie pokoju albo wpisanie kodu.
2. **Lobby:** skład drużyn i tryb gry. Przez internet widać kod pokoju i link do wysłania. Na żywo kod jest pod przyciskiem „Dołącz drugi telefon”, a gospodarz może dopisać osoby bez telefonu. Gdy nikt nie dołączył, partia toczy się na tym jednym urządzeniu, a dopisane osoby podpowiadają po kolei.
3. **Skojarzenia:** podpowiadający widzi układ i pisze trzy skojarzenia.
4. **Typowanie:** drużyna wybiera cyfry, mając pod ręką swoje hasła i archiwum.
5. **Odsłonięcie:** prawdziwy układ, oba typy i wynik.
6. **Przechwytywanie:** typowanie układu rywali, naszkicowane w widoku na komputer.
7. **Koniec gry:** wynik, tajne hasła obu drużyn i rewanż.

Drużyna naradza się na wewnętrznym czacie. Podpowiadający nie może w nim pisać, dopóki jego układ jest tajny.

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

- **Kategorie:** w jednej drużynie każde hasło jest z innej.
- **Bliźniaki:** hasła ze wspólnym oznaczeniem w ostatniej kolumnie, na przykład „zima” i „sanki”, nie trafiają do jednej drużyny.
- **Rodzaje:** każda drużyna dostaje od jednego do trzech haseł wieloznacznych. Ta reguła działa, gdy w wybranych paczkach jest ich od 25% do 75%. Przy mniejszym udziale te same hasła wracałyby w każdej partii.

Po partii gracze mogą oznaczyć hasła jako fajne albo słabe. Serwer zapisuje same liczby głosów, bez informacji, kto głosował. Wyniki są pod adresem [/api/ratings](https://przeciek.przeciek.workers.dev/api/ratings), od najsłabszych.

## Założenia techniczne i decyzje

Jeden serwer prowadzi pokoje dla wszystkich platform i sam pilnuje zasad. Do gracza trafiają tylko te dane, które wolno mu zobaczyć.

Strona internetowa działa też jako aplikacja: można ją zainstalować na Androidzie, iPhonie i Windowsie bez sklepów. Konta graczy nie są potrzebne: wystarczy imię i kod pokoju.

Ustalone 24 grudnia 2026:

- Gra nazywa się Aluzja i domyślnie mówi zwykłymi słowami. Motywy zostają jako dodatek.
- Adres gry na razie się nie zmienia.
- Gra jest po polsku.
- Aplikacja mobilna działa na Androidzie i iPhonie.
- Na start gra jest darmowa.
- Wygląd jest minimalistyczny: spokojne tło, stonowane kolory i jeden mocny przycisk na ekran.
- Gra ma dwa style: domyślny **Skupienie** (jedno duże skojarzenie i cztery kolorowe pola) i **Stół** (karty na suknie i w ręce). Każdy jest jasny i ciemny, domyślnie tak jak system.
- Styl wybiera się przed grą, w ustawieniach albo w lobby, i można go zmienić w trakcie. Wybór dotyczy tylko własnego ekranu i zostaje na urządzeniu.
