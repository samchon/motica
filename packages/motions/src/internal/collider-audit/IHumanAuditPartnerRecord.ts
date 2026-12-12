import type { AutoMovieEngineSchedule } from "@automovie/engine";

/**
 * One directed pair's record over the grid: the sample it is next due, the
 * greatest depth it read (or the nanometre a first record must pass) and its
 * advance over the grid.
 */
export interface IHumanAuditPartnerRecord {
  due: number;
  recorded: number;
  advance: ReturnType<typeof AutoMovieEngineSchedule.prepareAdvanceGrid>;
}
