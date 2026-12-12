/**
 * Keep a pair at its place in a reading, the end of it when it has none yet:
 * the place its row holds for the shape. Both its indices are small integers
 * the readings know, so the places are a table by them, not a search.
 */
export function keep<T>(out: T[], row: number[] | Int32Array, shape: number, pair: T): void {
  const at: number = row[shape]! < 0 ? out.length : row[shape]!;
  row[shape] = at;
  out[at] = pair;
}
