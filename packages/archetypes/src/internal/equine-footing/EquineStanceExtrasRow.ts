import type { AutoMovieArchetypeEquineComfortCue } from "../../animals/AutoMovieArchetypeEquineComfortCue";
import type { AutoMovieArchetypeEquineEncounterCue } from "../../animals/AutoMovieArchetypeEquineEncounterCue";

/** The comfort and encounter rows that use the shared stance planner. */
export type EquineStanceExtrasRow =
  | AutoMovieArchetypeEquineComfortCue.Row
  | AutoMovieArchetypeEquineEncounterCue.Row;
