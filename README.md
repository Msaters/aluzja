# Przeciek

Drużynowa gra słowna po polsku dla 4–8 osób. Dwie redakcje podpowiadają swoim, które tematy idą na pierwszą stronę, i próbują wyłapać przeciek u rywali.

Gra ma dwa tryby: **online** oraz **na żywo**, w którym aplikacja głównie losuje, a ludzie grają na głos i na kartkach.

- [Zasady gry](docs/ZASADY.md)
- [Plan budowy](docs/PLAN-PRZEGLADARKA.md)

## Uruchomienie

Potrzebny jest Node.js 22.19 lub nowszy.

```sh
npm ci
npm run dev
```

Działa już gra na jednym urządzeniu: gracze podchodzą po kolei po tematy i układy, a partia zapisuje się w przeglądarce. Serwer pokoi też jest gotowy, ale nie ma jeszcze swoich ekranów.

Strona i serwer działają pod jednym adresem, który wypisze terminal (zwykle `http://localhost:5173`).

| Polecenie           | Co robi                                                                            |
| ------------------- | ---------------------------------------------------------------------------------- |
| `npm test`          | Testy                                                                              |
| `npm run test:e2e`  | Cała partia przeklikana w przeglądarce; najpierw `npx playwright install chromium` |
| `npm run typecheck` | Sprawdzenie typów                                                                  |
| `npm run lint`      | Sprawdzenie stylu; `npm run format` poprawia                                       |
| `npm run build`     | Budowa strony i serwera                                                            |

Do zmiany zależności używaj npm 11 (`npx npm@11 install`). npm 10 przerywa ich wyliczanie błędem `edgesOut`, ale `npm ci` działa w nim poprawnie.

## Układ kodu

| Folder              | Zawartość                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `packages/engine`   | Zasady gry jako czyste funkcje: `reduce` zmienia stan, `viewFor` buduje widok gracza bez cudzych sekretów |
| `packages/protocol` | Komunikaty między graczem a serwerem, ich sprawdzanie i kody pokoi                                        |
| `apps/web`          | Strona (React)                                                                                            |
| `apps/server`       | Serwer (Cloudflare Worker, jeden Durable Object na pokój)                                                 |
| `data/hasla.csv`    | 288 haseł w 12 kategoriach                                                                                |
