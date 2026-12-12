import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeHospitalBed } from "../../furniture/AutoMovieArchetypeHospitalBed";
import { hospitalBedConstruction } from "./hospitalBedConstruction";

/** Build a hospital bed with four casters, a litter, a mattress and fixed rails. */
export function createHospitalBedArchetype(
  params: AutoMovieArchetypeHospitalBed.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHospitalBed.Affordance,
  AutoMovieArchetypeHospitalBed.Dimension
> {
  return hospitalBedConstruction(params, seed);
}
