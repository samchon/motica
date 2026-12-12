import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeDragged } from "../../vehicles/AutoMovieArchetypeDragged";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { DRAGGED_DIMENSIONS } from "./DRAGGED_DIMENSIONS";
import { DRAGGED_SIDES } from "./DRAGGED_SIDES";
import { DRAGGED_SIZES } from "./DRAGGED_SIZES";
import { DRAGGED_UNITS } from "./DRAGGED_UNITS";

/**
 * A load drawn along the ground by a horse's traces rather than rolled on
 * wheels: a walking mouldboard plough, a harrow, a chained log or a sledge on
 * runners.
 */
export function createDraggedArchetype(
  params: AutoMovieArchetypeDragged.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDragged.Affordance,
  AutoMovieArchetypeDragged.Dimension
> {
  if (!Object.hasOwn(DRAGGED_SIZES, params.kind))
    return refuseArchetypeVariant("dragged", "kind", params.kind, DRAGGED_SIZES);
  const d: Record<AutoMovieArchetypeDragged.Dimension, number> = {
    ...DRAGGED_SIZES[params.kind],
  };
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDragged.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDragged.Dimension>(
      "dragged",
      DRAGGED_UNITS,
      undefined,
    );
  for (const key of DRAGGED_DIMENSIONS) {
    const value: number = params[key] ?? d[key];
    d[key] = value;
    if (!Number.isFinite(value) || value <= 0) {
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: "dragged",
        axis: key,
        value,
        feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: DRAGGED_UNITS[key] },
        reason: "must be finite and positive",
        fix: "give the load positive sizes and mass",
      }));
      continue;
    }
    draw.derive(key, value);
  }
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  function v(x: number, y: number, z: number): IAutoMovieVector3 {
    return {
      x,
      y,
      z,
    };
  }
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDragged.Affordance,
    AutoMovieArchetypeDragged.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: params.kind,
    draw,
  });
  const front: number = d.length / 2;
  let hitch: number = d.height;
  if (params.kind === "plough") {
    // The beam from the clevis down and back to the frog over the share; the handles rising back from it.
    hitch = d.height;
    builder.rod("beam", 0.04, v(0, hitch, front), v(0, 0.3, -front / 4));
    builder.box("share", v(d.width, 0.05, 0.35), v(0, 0.025, 0));
    builder.box("mouldboard", v(0.03, 0.25, 0.4), v(-d.width / 2, 0.15, -0.05));
    for (const [side, sign] of DRAGGED_SIDES) {
      builder.rod(
        `handle-${side}`,
        0.02,
        v((sign * 0.05) / 2, 0.3, -front / 4),
        v((sign * d.handleSpread) / 2, d.handleHeight, -front),
      );
      builder.affordance({
        id: side === "left" ? "leftHandle" : "rightHandle",
        kind: "bar",
        symmetry: "round",
        frame: AutoMovieArchetypeFrame.upright(
          v((sign * d.handleSpread) / 2, d.handleHeight, -front),
        ),
        extent: null,
        grip: "power",
        aperture: 0.04,
        length: 0.12,
      });
    }
    builder.affordance({
      id: "share",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(v(0, 0, 0)),
      extent: null,
      width: d.width,
      depth: 0.35,
    });
  } else if (params.kind === "harrow") {
    hitch = d.height;
    builder.box("frame", v(d.width, 0.06, d.length), v(0, d.height, 0));
    for (let i: number = 0; i < 5; i++)
      for (let j: number = 0; j < 4; j++)
        builder.rod(
          `tine-${i}-${j}`,
          0.012,
          v(
            -d.width / 2 + (d.width * (i + 0.5)) / 5,
            d.height,
            -front + (d.length * (j + 0.5)) / 4,
          ),
          v(
            -d.width / 2 + (d.width * (i + 0.5)) / 5,
            0,
            -front + (d.length * (j + 0.5)) / 4,
          ),
        );
  } else if (params.kind === "log") {
    hitch = d.width / 2;
    builder.rod(
      "log",
      d.width / 2,
      v(0, d.width / 2, -front),
      v(0, d.width / 2, front),
    );
  } else {
    hitch = d.height;
    for (const [side, sign] of DRAGGED_SIDES)
      builder.box(
        `runner-${side}`,
        v(0.06, 0.08, d.length),
        v((sign * (d.width - 0.06)) / 2, 0.04, 0),
      );
    builder.box(
      "bed",
      v(d.width, 0.05, d.length * 0.9),
      v(0, d.height - 0.025, 0),
    );
    builder.affordance({
      id: "bed",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(v(0, d.height, 0)),
      extent: null,
      width: d.width,
      depth: d.length * 0.9,
    });
  }
  builder.affordance({
    id: "coupling",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.upright(v(0, hitch, front)),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
