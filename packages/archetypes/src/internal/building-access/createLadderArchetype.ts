import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeLadder } from "../../architecture/AutoMovieArchetypeLadder";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { LADDER_BANDS } from "./LADDER_BANDS";
import { LADDER_RUNGS } from "./LADDER_RUNGS";
import { LADDER_UNITS } from "./LADDER_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Creates an aluminium ladder with the feet at floor height and rung grips
 * facing the climber's approach from `+Z`.
 */
export function createLadderArchetype(
  params: AutoMovieArchetypeLadder.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLadder.Affordance,
  AutoMovieArchetypeLadder.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLadder.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLadder.Dimension>(
      "ladder",
      LADDER_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeLadder.Kind = params.kind;
  const rungs: number = params.rungs ?? 10;
  if (!Number.isInteger(rungs) || rungs < 2 || rungs > LADDER_RUNGS)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "ladder",
      axis: "rungs",
      value: rungs,
      feasible: {
        kind: "range",
        minimum: 2,
        maximum: LADDER_RUNGS,
        unit: "",
      },
      reason: `a ladder has 2 to ${LADDER_RUNGS} rungs, not ${rungs}`,
      fix: "give a whole number of rungs",
    }));
  if (!Object.hasOwn(LADDER_BANDS, kind)) {
    const variant = refuseArchetypeVariant(draw.archetype, "kind", kind, LADDER_BANDS);
    return { ...variant, errors: [...variant.errors, ...refusedArchetypeConstruction(errors).errors] };
  }
  const d: Record<AutoMovieArchetypeLadder.Dimension, number> =
    draw.dimensions(LADDER_BANDS[kind], LADDER_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const rungNumbers: number[] = Array.from(
    { length: rungs },
    (_: unknown, index: number): number => index + 1,
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLadder.Affordance,
    AutoMovieArchetypeLadder.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: `${kind} ladder`,
    draw,
  });

  // The ladder's own line: up, tilted back toward the wall at -Z by the pitch from the floor.
  const pitch: number = d.pitch * AutoMovieArchetypeUnits.DEGREE;
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    Math.sin(pitch),
    -Math.cos(pitch),
  );
  const out: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    Math.cos(pitch),
    Math.sin(pitch),
  );
  const length: number = (rungs + 1) * d.spacing;
  const radius: number = d.rungDiameter / 2;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const foot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      sign * (d.width / 2 + radius),
      0,
      0,
    );
    builder.rod(
      `rail-${side}`,
      radius,
      foot,
      AutoMovieEngineVector3.add(
        foot,
        AutoMovieEngineVector3.scale(along, length),
      ),
      { color: "#b9bcc0" },
    );
    builder.affordance({
      id: `${side}Rail`,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.add(
          foot,
          AutoMovieEngineVector3.scale(along, length / 2),
        ),
        out,
        along,
      ),
      extent: null,
      grip: "power",
      aperture: 2 * radius,
      length,
    });
  }
  for (const k of rungNumbers) {
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      along,
      k * d.spacing,
    );
    builder.rod(
      `rung-${k}`,
      radius,
      AutoMovieEngineVector3.add(
        at,
        AutoMovieEngineVector3.create(-d.width / 2, 0, 0),
      ),
      AutoMovieEngineVector3.add(
        at,
        AutoMovieEngineVector3.create(d.width / 2, 0, 0),
      ),
      { color: "#b9bcc0" },
    );
    builder.affordance({
      id: `rung${k}`,
      kind: "bar",
      materialPart: `rung-${k}`,
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        at,
        out,
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * radius,
      length: d.width,
    });
  }
  return { success: true, value: builder.build(d.mass * rungs) };
}
