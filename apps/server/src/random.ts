/** Losowość kryptograficzna, więc układów, tematów i kodów pokoi nie da się przewidzieć. */
export const random = (): number => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 2 ** 32;
