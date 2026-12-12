import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeCloth } from "../../props/AutoMovieArchetypeCloth";

/** The cloth's own dimensions, which every model draws. */
type Panel = "width" | "length" | "thickness" | "arealMass";

/**
 * The band of each cloth's free dimensions, by model: every model's panel, and
 * a flag's staff.
 */
export const CLOTH_BANDS: {
  readonly [model in Exclude<AutoMovieArchetypeCloth.Model, "flag">]: Readonly<
    Record<Panel, IAutoMovieArchetypeBand>
  >;
} & {
  readonly flag: Readonly<
    Record<Panel | "staffLength" | "staffDiameter", IAutoMovieArchetypeBand>
  >;
} = {
  towel: {
    width: AutoMovieArchetypeBand.metres(
      0.6,
      0.8,
      "an estimate: a bath towel's width as retail bath towels are sized, about 27 to 30 inches; no standard was read",
      true,
    ),
    length: AutoMovieArchetypeBand.metres(
      1.2,
      1.5,
      "an estimate: a bath towel's length, about 50 to 58 inches; no standard was read",
      true,
    ),
    thickness: AutoMovieArchetypeBand.metres(
      0.003,
      0.006,
      "an estimate: a terry towel's pile thickness; no measurement was read",
      true,
    ),
    arealMass: AutoMovieArchetypeBand.of(
      "kg/m2",
      0.4,
      0.7,
      "an estimate: bath towels as sold at 400 to 700 grams per square metre; no standard was read",
      true,
    ),
  },
  sheet: {
    width: AutoMovieArchetypeBand.metres(
      1.68,
      2.74,
      "an estimate: a flat sheet from a US twin's 66 inches to a king's 108; no standard was read",
      true,
    ),
    length: AutoMovieArchetypeBand.metres(
      2.44,
      2.59,
      "an estimate: a flat sheet's 96 to 102 inches; no standard was read",
      true,
    ),
    thickness: AutoMovieArchetypeBand.metres(
      0.0002,
      0.0005,
      "an estimate: a woven cotton sheeting's thickness; no measurement was read",
      true,
    ),
    arealMass: AutoMovieArchetypeBand.of(
      "kg/m2",
      0.1,
      0.16,
      "an estimate: cotton percale and sateen sheeting at 100 to 160 grams per square metre; no standard was read",
      true,
    ),
  },
  flag: {
    width: AutoMovieArchetypeBand.metres(
      0.6,
      0.91,
      "an estimate: a carried flag's hoist, 2 to 3 feet as flags are sold; no standard was read",
      true,
    ),
    length: AutoMovieArchetypeBand.metres(
      0.91,
      1.52,
      "an estimate: a carried flag's fly, 3 to 5 feet; no standard was read",
      true,
    ),
    thickness: AutoMovieArchetypeBand.metres(
      0.0002,
      0.0005,
      "an estimate: a nylon or polyester bunting's thickness; no measurement was read",
      true,
    ),
    arealMass: AutoMovieArchetypeBand.of(
      "kg/m2",
      0.06,
      0.15,
      "an estimate: nylon and polyester flag cloth at 60 to 150 grams per square metre; no standard was read",
      true,
    ),
    staffLength: AutoMovieArchetypeBand.metres(
      1.5,
      2.4,
      "an estimate: a hand-carried flag staff, floor to top; no standard was read",
      true,
    ),
    staffDiameter: AutoMovieArchetypeBand.metres(
      0.02,
      0.035,
      "an estimate: a wooden or aluminium flag staff's diameter; no standard was read",
      true,
    ),
  },
};
