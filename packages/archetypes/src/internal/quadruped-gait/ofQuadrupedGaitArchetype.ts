import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { admitQuadrupedGaitArchetype } from "./admitQuadrupedGaitArchetype";

/** Reads the table of a gait that the caller already admitted. */
export function ofQuadrupedGaitArchetype(species: AutoMovieArchetypeQuadrupedGait.ClockSource, gait: AutoMovieArchetypeQuadrupedGait.Gait): AutoMovieArchetypeQuadrupedGait.IGait {
  const found = admitQuadrupedGaitArchetype(species, gait, "gait");
  if (!found.success) throw found.errors[0]!;
  return found.value;
}
