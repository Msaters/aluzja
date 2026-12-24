# Pytania i rzeczy do zrobienia przez Ciebie

Stan na 24 grudnia 2026. Nic z tej listy nie zatrzymuje pracy. Przy każdym punkcie jest to, co przyjąłem na razie.

## Do sprawdzenia na kontach

1. **Czy konto jest na darmowym planie, bez podpiętej karty?** Nie mam stąd wglądu w ustawienia konta. W panelu Cloudflare, w Workers & Pages → Plans, powinno być zaznaczone „Free”, a w Billing nie powinno być żadnej karty ani subskrypcji. Gra używa tylko rzeczy dostępnych za darmo. Po przekroczeniu dziennego limitu darmowy plan przestaje odpowiadać do 1:00 w nocy (zimą), zamiast naliczać opłaty.
2. **Czy na GitHubie masz podpiętą kartę?** Testy korzystają z [darmowej puli GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions), około 2000 minut miesięcznie, a dotąd zużyły mniej niż 150. Bez karty po wyczerpaniu puli testy po prostu staną. Jeśli karta jest, ustaw w Settings → Billing budżet Actions na 0 $.
3. **Czy zmienić adres gry?** Teraz to `przeciek.msaters123-0e5.workers.dev`, a jego środek pochodzi od Twojego e-maila. Najlepiej zmienić go przed wysłaniem linku znajomym, bo wtedy zmienia się adres gry. Robi się to w [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) przyciskiem „Change” obok „Your subdomain”. Napisz mi potem nowy adres.
4. **Czy wyłączyć próbne budowanie innych gałęzi?** Cloudflare próbuje budować też gałęzie robocze i dostaje się wtedy czerwony znaczek na GitHubie. Gry to nie psuje. Wyłącza się to w projekcie `przeciek`: Settings → Build → Branch control, odznacz „Enable Preview Builds”.

## Do sprawdzenia na prawdziwych urządzeniach

5. **Jak gra działa na Twoich telefonach, zwłaszcza na iPhonie?** U siebie testuję tylko w przeglądarkach na komputerze, które udają telefon. Najbardziej ciekawi mnie: przytrzymanie przycisku z tematami, wysyłanie zaproszenia, powrót po zablokowaniu ekranu i klawiatura zasłaniająca pola tropów.
6. **Czy da się zagrać jedną partię przez internet w cztery osoby?** To pokaże, czy czas i trudność haseł są dobre.

## Decyzje o grze

7. **Czas na ruch przez internet:** przyjąłem 90 sekund, a gospodarz może wybrać od 1 do 3 minut albo grę bez limitu. Pasuje?
8. **Kto przechodzi dalej po odsłonięciu układu:** gospodarz, a gdy nic nie kliknie, zegar po 15 sekundach. Pasuje?
9. **Które hasła są za trudne albo za łatwe?** Lista jest w `data/hasla.csv`. Wystarczy, że wypiszesz złe.

## Co dalej

10. **Co robimy po tej wersji?** Do wyboru: ostateczny wygląd, strona instalowana jak aplikacja albo wersja angielska. Zacząłbym od strony instalowanej jak aplikacja (PWA). Dostaje ikonę na ekranie głównym Androida, iPhone'a i Windowsa, jest darmowa i nie wymaga sklepów ani Maca. Osobne aplikacje do sklepów można dorobić później.
11. **Czy masz dostęp do komputera Mac?** Bez niego aplikacji na iPhone'a nie da się zbudować na miejscu, a wydanie jej w App Store wymaga płatnego konta Apple. Na razie iPhone gra przez stronę i to nic nie kosztuje.
