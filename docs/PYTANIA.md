# Pytania i rzeczy do zrobienia przez Ciebie

Stan na 24 grudnia 2026.

## Ustalone

- Konto Cloudflare jest na darmowym planie.
- Adres gry to [przeciek.przeciek.workers.dev](https://przeciek.przeciek.workers.dev).
- Czas na ruch przez internet to 90 sekund, a gospodarz zmienia go w lobby.
- Następny krok to strona instalowana jak aplikacja, za darmo i bez sklepów.

## Po kolei

1. **Zainstaluj grę na telefonie i na Windowsie.** Na stronie startowej wybierz „Zainstaluj na tym urządzeniu”.
2. **Zagraj próbną partię na prawdziwych telefonach, najlepiej też na iPhonie.** Najbardziej ciekawi mnie: przytrzymanie przycisku z tematami, wysyłanie zaproszenia, powrót po zablokowaniu ekranu i klawiatura zasłaniająca pola tropów.
3. **Wypisz hasła za trudne albo za łatwe.** Lista jest w `data/hasla.csv`.

## Pytania

4. **Czy na GitHubie albo w Cloudflare masz podpiętą kartę?** Testy korzystają z [darmowej puli GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions), około 2000 minut miesięcznie. Bez karty po wyczerpaniu puli testy po prostu staną. Jeśli karta jest, ustaw w Settings → Billing budżet Actions na 0 $.
5. **Kto przechodzi dalej po odsłonięciu układu?** Teraz gospodarz, a gdy nic nie kliknie, zegar po 15 sekundach. Pasuje?
6. **Czy wyłączyć próbne budowanie innych gałęzi?** Daje tylko czerwony znaczek na GitHubie. Wyłącza się to w projekcie `przeciek`: Settings → Build → Branch control, odznacz „Enable Preview Builds”.
7. **Co robimy potem?** Proponuję ostateczny wygląd. Druga możliwość to wersja angielska.
