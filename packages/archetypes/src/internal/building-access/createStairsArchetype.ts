import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeStairs } from "../../architecture/AutoMovieArchetypeStairs";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IStairsOccupancyModel } from "./IStairsOccupancyModel";
import { STAIRS_BANDS } from "./STAIRS_BANDS";
import { STAIRS_CLEARANCE } from "./STAIRS_CLEARANCE";
import { STAIRS_EXTENSION } from "./STAIRS_EXTENSION";
import { STAIRS_LANDING } from "./STAIRS_LANDING";
import { STAIRS_OCCUPANCIES } from "./STAIRS_OCCUPANCIES";
import { STAIRS_STEPS } from "./STAIRS_STEPS";
import { STAIRS_UNITS } from "./STAIRS_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Creates a straight flight rising along `+Z`, with a level landing at its top. */
export function createStairsArchetype(
  params: AutoMovieArchetypeStairs.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStairs.Affordance,
  AutoMovieArchetypeStairs.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStairs.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeStairs.Dimension>(
      "stairs",
      STAIRS_UNITS,
      seed,
      params,
      errors,
    );
  const steps: number = params.steps ?? 12;
  if (!Number.isInteger(steps) || steps < 2 || steps > STAIRS_STEPS)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "stairs",
      axis: "steps",
      value: steps,
      feasible: {
        kind: "range",
        minimum: 2,
        maximum: STAIRS_STEPS,
        unit: "",
      },
      reason: `a flight has 2 to ${STAIRS_STEPS} risers between landings, not ${steps}`,
      fix: "give a whole number of risers, and join flights with landings for a taller rise",
    }));
  const rail: AutoMovieArchetypeStairs.Rail = params.rail ?? "both";
  const railChoices: readonly AutoMovieArchetypeStairs.Rail[] = ["left", "right", "both", "none"];
  if (!railChoices.includes(rail))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "stairs",
      axis: "rail",
      value: rail,
      feasible: { kind: "alternatives", values: railChoices },
      reason: "the stair flight has no rail layout with this name",
      fix: "choose one of the listed rail layouts",
    }));
  const occupancy: IStairsOccupancyModel =
    draw.model<AutoMovieArchetypeStairs.Occupancy>(
      "occupancy",
      params.occupancy,
      STAIRS_OCCUPANCIES,
    );
  const d: Record<AutoMovieArchetypeStairs.Dimension, number> = {
    ...draw.dimensions(STAIRS_BANDS),
    width: occupancy.figures.width!,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const stepNumbers: number[] = Array.from(
    { length: steps },
    (_: unknown, index: number): number => index + 1,
  );
  const {
    riser,
    tread,
    width,
  }: Record<AutoMovieArchetypeStairs.Dimension, number> = d;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStairs.Affordance,
    AutoMovieArchetypeStairs.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "stairs",
    draw,
  });

  // Treads 1 to steps - 1, then the landing at the top; each nosing is the front edge of its tread.
  const landing: number = Math.min(width, STAIRS_LANDING);
  for (const k of stepNumbers) {
    const depth: number = k === steps ? landing : tread;
    builder.box(
      k === steps ? "landing" : `step-${k}`,
      AutoMovieEngineVector3.create(width, k * riser, depth),
      AutoMovieEngineVector3.create(
        0,
        (k * riser) / 2,
        (k - 1) * tread + depth / 2,
      ),
      { color: "#b9b4a8" },
    );
    builder.affordance({
      id: `step${k}`,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, k * riser, (k - 1) * tread),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
      ),
      extent: null,
      length: width,
    });
  }
  builder.affordance({
    id: "landing",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        steps * riser,
        (steps - 1) * tread + landing / 2,
      ),
    ),
    extent: null,
    width,
    depth: landing,
  });

  // A rail: the sloped run above the nosing line, its level top extension, and a post at each end.
  const radius: number = d.railDiameter / 2;
  const top: number = (steps - 1) * tread;

  // The rail's axis lies below the top of its gripping surface by its radius measured vertically, which on the slope is the radius over the slope's cosine.
  const drop: number = (radius * Math.hypot(riser, tread)) / tread;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    if (rail !== "both" && rail !== side) continue;
    const x: number =
      sign * (width / 2 - STAIRS_CLEARANCE - radius);
    const low: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      x,
      d.railHeight - drop,
      -tread,
    );
    const high: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      x,
      steps * riser + d.railHeight - drop,
      top,
    );
    const end: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      x,
      high.y,
      top + STAIRS_EXTENSION,
    );
    builder.rod(`rail-${side}`, radius, low, high, { color: "#55595f" });
    builder.rod(`rail-top-${side}`, radius, high, end, { color: "#55595f" });
    builder.rod(
      `post-low-${side}`,
      radius,
      AutoMovieEngineVector3.create(x, 0, -tread),
      low,
      {
        color: "#55595f",
      },
    );
    builder.rod(
      `post-high-${side}`,
      radius,
      AutoMovieEngineVector3.create(x, steps * riser, end.z),
      end,
      { color: "#55595f" },
    );
    builder.affordance({
      id: `${side}Rail`,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(low, high),
          0.5,
        ),
        AutoMovieEngineVector3.create(0, tread, -riser),
        AutoMovieEngineVector3.create(0, riser, tread),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * radius,
      length: AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(high, low),
      ),
    });
  }
  return { success: true, value: builder.build(d.mass * steps) };
}
