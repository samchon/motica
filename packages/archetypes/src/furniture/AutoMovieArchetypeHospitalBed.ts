import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createHospitalBedArchetype } from "../internal/bed-geometry/createHospitalBedArchetype";
import { type AutoMovieArchetypeBed } from "./AutoMovieArchetypeBed";

/** Constructs a caster hospital bed with a patient surface and fixed side rails. */
export namespace AutoMovieArchetypeHospitalBed {
  /**
   * Build a hospital bed with four casters, a litter, a mattress and fixed
   * rails.
   *
   * The side seats mark the long mattress edges beside the raised rail solids.
   * The rail bars expose grasp frames at their tops.
   *
   * @param params Optional ID and fixed dimensions in the hospital bed bands.
   *   The ID defaults to `bed`.
   * @param seed Numeric seed for omitted dimensions. Without it the patient
   *   surface is 0.7025 metres above the floor.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeHospitalBed.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHospitalBed.Affordance,
    AutoMovieArchetypeHospitalBed.Dimension
  > {
    return createHospitalBedArchetype(params, seed);
  }

  /**
   * Patient and outer frame dimensions, litter height, mattress thickness and
   * rail rise in metres, plus mass in kilograms.
   */
  export type Dimension =
    | "length"
    | "litter"
    | "mass"
    | "overallLength"
    | "overallWidth"
    | "rail"
    | "thickness"
    | "width";

  /**
   * The affordance ids. The bed's head is toward `-Z`:
   *
   * - `surface`: the mattress's top, the `litter` height plus the mattress
   *   `thickness` above the floor, an unrotated surface frame at its centre,
   *   `width` along `X` by `length` along `Z`, where a patient lies.
   * - `leftSide`, `rightSide`: the mattress's long edges on `+X` and `-X`, seats
   *   facing outward where a patient sits on the edge. Each frame sits at the
   *   edge's middle with `+Y` up; the seat runs the `length` and reaches half
   *   the `width` in.
   * - `leftRail`, `rightRail`: the fixed siderails' tops on `+X` and `-X`, the
   *   `rail` rise above the mattress, bars a hand grips in a power grip along
   *   the mattress's `length`. Each frame sits at the rail's middle with `+X`
   *   along `+Z` and `+Y` pointing out from the bed; the flat panel top makes
   *   the grasp repeat after half a turn.
   */
  export type Affordance =
    | "leftRail"
    | "leftSide"
    | "rightRail"
    | "rightSide"
    | "surface";

  /**
   * Optional ID and fixed values in the hospital bed bands, including litter
   * height, rail rise and empty mass.
   */
  export type IParams = Pick<
    AutoMovieArchetypeBed.IParams,
    | "id"
    | "width"
    | "length"
    | "overallLength"
    | "overallWidth"
    | "litter"
    | "thickness"
    | "rail"
    | "mass"
  >;
}
