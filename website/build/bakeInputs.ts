import { bakeCache } from "./bakeCache";

/**
 * The parent loads this before the Gallery and its readers. A worker inherits
 * that input interval from the parent, which checks it again before accepting
 * the worker's verdicts.
 */
export const checkLoadedBakeInputs: (() => void) | null =
  process.argv[2] === "--child" ? null : bakeCache.prepareSourceLoadCheck();
