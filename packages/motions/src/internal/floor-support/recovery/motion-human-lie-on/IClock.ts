/**
 * One stage's clock: where it starts, seconds, and its ratio at a time.
 */
export interface IClock {
  start: number;
  end: number;
  ratio: (t: number) => number;
}
