import type { Ratings } from '@przeciek/protocol';

/** Wersja w jednym pliku działa bez serwera, więc nie ma w niej pokoi ani oceniania haseł. */
export const HAS_SERVER = import.meta.env.VITE_NO_SERVER !== 'true';

/** Zwraca `false`, gdy ocen nie udało się zapisać, na przykład bez internetu. */
export async function sendRatings(ratings: Ratings): Promise<boolean> {
  try {
    const response = await fetch('/api/ratings', { method: 'POST', body: JSON.stringify(ratings) });
    return response.ok;
  } catch {
    return false;
  }
}
