/**
 * Refuse a mounted film: dispose it, then throw `error`; when the disposal
 * throws too, throw both as one `AggregateError` with the message `both`.
 */
export function refuseFilmMount(
  film: { dispose(): void },
  error: unknown,
  both: string,
): never {
  try {
    film.dispose();
  } catch (disposeError) {
    throw new AggregateError([error, disposeError], both);
  }
  throw error;
}
