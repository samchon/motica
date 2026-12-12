import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeCellFront } from "../../architecture/AutoMovieArchetypeCellFront";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { CELL_FRONT_BANDS } from "./CELL_FRONT_BANDS";
import { CELL_FRONT_ESTIMATES as ESTIMATES } from "./CELL_FRONT_ESTIMATES";
import { CELL_FRONT_UNITS } from "./CELL_FRONT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A prison cell's barred front across the cell's width: upright round bars at
 * the maker's centres from the floor to the cell's ceiling, braced by
 * horizontal flat bars at the maker's spacing.
 */
export function createCellFrontArchetype(
  params: AutoMovieArchetypeCellFront.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCellFront.Affordance,
  AutoMovieArchetypeCellFront.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCellFront.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCellFront.Dimension>(
      "cellFront",
      CELL_FRONT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeCellFront.Dimension, number> =
    draw.dimensions(CELL_FRONT_BANDS);
  // As many bars as fit inside the width at the drawn centres: the first bar's
  // round section and then one centre per further bar.
  const width: number = params.width;
  const narrowest: number = d.spacing + d.diameter;
  if (!Number.isFinite(width) || (Number.isFinite(narrowest) && width < narrowest))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "cellFront",
      axis: "width",
      value: width,
      feasible: Number.isFinite(narrowest) ? {
        kind: "range",
        minimum: narrowest,
        maximum: null,
        unit: "m",
      } : null,
      reason: `a cell front holds at least two bars at ${d.spacing} m centres, not in ${width} m`,
      fix: `give the cell's width, at least ${narrowest} m`,
    }));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const bars: number = Math.floor((width - d.diameter) / d.spacing) + 1;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCellFront.Affordance,
    AutoMovieArchetypeCellFront.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "cell front",
    draw,
  });
  const span: number = (bars - 1) * d.spacing;
  for (let k: number = 0; k < bars; k++) {
    const x: number = -span / 2 + k * d.spacing;
    builder.rod(
      `bar-${k + 1}`,
      d.diameter / 2,
      AutoMovieEngineVector3.create(x, 0, 0),
      AutoMovieEngineVector3.create(x, d.height, 0),
      {
        color: "#5d6166",
        surface: "steel",
      },
    );
    builder.affordance({
      id: `bar${k + 1}`,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, d.height / 2, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.diameter,
      length: d.height,
    });
  }
  for (
    let y: number = d.brace, k: number = 1;
    y < d.height;
    y += d.brace, k++
  )
    builder.box(
      `flat-${k}`,
      AutoMovieEngineVector3.create(
        span + d.diameter,
        ESTIMATES.flat,
        d.flat,
      ),
      AutoMovieEngineVector3.create(0, y, -d.diameter / 2 - d.flat / 2),
      { color: "#5d6166", surface: "steel" },
    );
  return { success: true, value: builder.build(d.mass * bars) };
}
