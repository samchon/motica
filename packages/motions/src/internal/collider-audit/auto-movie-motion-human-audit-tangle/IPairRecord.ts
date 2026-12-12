import type { AutoMovieEngineSchedule } from "@automovie/engine";

/**
 * One pair's record over the grid: the instant it is next due, its place among
 * those kept (-1 for none), the greatest depth it read (or the nanometre a
 * first record must pass) and its advance over the grid.
 */
export interface IPairRecord {
  due: number;
  kept: number;
  recorded: number;
  advance: ReturnType<typeof AutoMovieEngineSchedule.prepareAdvanceGrid>;
}
