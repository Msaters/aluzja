# Pytania i rzeczy do zrobienia przez Ciebie

Stan na 24 grudnia 2026.

## Ustalone

- Gra nazywa się Aluzja i domyślnie mówi zwykłymi słowami. Osiem motywów zostaje jako dodatek.
- Konto Cloudflare jest na darmowym planie.
- Adres gry to [przeciek.przeciek.workers.dev](https://przeciek.przeciek.workers.dev).
- Czas na ruch przez internet to 90 sekund, a gospodarz zmienia go w lobby.
- Gra instaluje się jak aplikacja, za darmo i bez sklepów.
- Wygląd: styl Skupienie jako domyślny, a Stół jako drugi.

## Sprawdzone na emulatorach

- Całe partie w jednym pokoju, na adresie gry: Chrome na Androidzie, Safari na Macu, Edge i Firefox na Windowsie oraz Chrome na Linuksie. Wszystkie doszły do końca, także z dogrywką.
- Android: przytrzymanie przycisku z hasłami działa, a po wyjściu do innej aplikacji gra łączy się sama w około 1,5 sekundy.
- iPhone: Safari na symulatorze otwiera grę z zaproszenia, ale całej partii jeszcze nie rozegrało.
- Próby na maszynach GitHuba są wstrzymane, najpierw kończymy wygląd gry. Na czym stanęło, opisuje README.

## Po kolei

1. **Zainstaluj grę na telefonie i na Windowsie.** Na stronie startowej wybierz „Zainstaluj na tym urządzeniu”.
2. **Zagraj próbną partię na prawdziwych telefonach, najlepiej też na iPhonie.** Emulatory nie pokażą mi dwóch rzeczy: czy klawiatura nie zasłania pól tropów i czy wysyłanie zaproszenia otwiera Twoje komunikatory. Na iPhonie sprawdź też przytrzymanie przycisku z hasłami i powrót po zablokowaniu ekranu.
3. **Wypisz hasła za trudne albo za łatwe.** Lista jest w `data/hasla.csv`.

## Pytania

4. **Czy na GitHubie albo w Cloudflare masz podpiętą kartę?** Testy korzystają z [darmowej puli GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions), około 2000 minut miesięcznie. Bez karty po wyczerpaniu puli testy po prostu staną. Jeśli karta jest, ustaw w Settings → Billing budżet Actions na 0 $.
5. **Kto przechodzi dalej po odsłonięciu układu?** Teraz gospodarz, a gdy nic nie kliknie, zegar po 15 sekundach. Pasuje?
6. **Czy wyłączyć próbne budowanie innych gałęzi?** Daje tylko czerwony znaczek na GitHubie. Wyłącza się to w projekcie `przeciek`: Settings → Build → Branch control, odznacz „Enable Preview Builds”.
7. **Czy zmienić adres gry?** Teraz ma w sobie starą nazwę. Domena `aluzja.app` była wolna 24 grudnia 2026, ale jest płatna. Po zmianie dawne linki i zapisane partie przestaną działać, jeśli stary adres nie zostanie obok nowego.
8. **Kto sprawdzi znak towarowy?** Przed wydaniem w sklepach trzeba przejrzeć rejestry UPRP i EUIPO oraz Google Play.
