import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { UP } from "../world-axes/UP";
import { CAR_BODY_PAINT } from "./CAR_BODY_PAINT";
import { CAR_RECIPE_HANDLE } from "./CAR_RECIPE_HANDLE";
import { CAR_RECIPE_TAILGATE } from "./CAR_RECIPE_TAILGATE";
import type { ICarBodyLayout } from "./ICarBodyLayout";

/**
 * A pickup's bed behind its cab: the floor at the lift-in height, the sides
 * and front, the tailgate on a hinge at its foot with a grip at its top edge,
 * and the `bed` surface.
 */
export function bedCarRear(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  >,
  l: ICarBodyLayout,
): void {
  const inner: number = l.d.bedWidth!;
  const floor: number = l.d.bedFloor!;
  const length: number = l.d.bedLength!;
  const middle: number = (l.back + l.rear) / 2;
  const rail: number = l.belt;
  builder.box(
    "cab-back",
    AutoMovieEngineVector3.create(l.d.width!, l.top - l.floor, 0.04),
    AutoMovieEngineVector3.create(0, (l.top + l.floor) / 2, l.back + 0.02),
    { color: CAR_BODY_PAINT },
  );
  builder.box(
    "bed-floor",
    AutoMovieEngineVector3.create(inner, 0.06, length),
    AutoMovieEngineVector3.create(0, floor - 0.03, middle),
    {
      color: CAR_BODY_PAINT,
    },
  );
  for (const [name, x] of [
    ["bed-left", (inner + l.d.width!) / 4],
    ["bed-right", -(inner + l.d.width!) / 4],
  ] as const)
    builder.box(
      name,
      AutoMovieEngineVector3.create(
        (l.d.width! - inner) / 2,
        rail - floor + 0.06,
        length,
      ),
      AutoMovieEngineVector3.create(x, (rail + floor - 0.06) / 2, middle),
      { color: CAR_BODY_PAINT },
    );
  builder.box(
    "tailgate",
    AutoMovieEngineVector3.create(inner, rail - floor, TAILGATE_THICKNESS),
    AutoMovieEngineVector3.create(
      0,
      (rail + floor) / 2,
      l.rear + TAILGATE_THICKNESS / 2,
    ),
    { color: CAR_BODY_PAINT },
  );

  // The tailgate's hinge lies along its foot with `+Y` along `-X`, so a positive turn lowers its top toward `-Z`, out of the bed; it opens to level.
  builder.affordance({
    id: "tailgate",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, floor, l.rear + TAILGATE_THICKNESS / 2),
      AutoMovieEngineVector3.create(-1, 0, 0),
      UP,
    ),
    extent: null,
    travel: CAR_RECIPE_TAILGATE,
    parts: ["tailgate"],
  });
  // The opener stands behind the car and hooks the tailgate's top edge at its middle on the outer face; the grip rides the hinge.
  builder.affordance({
    id: "tailgateGrip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, rail, l.rear),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: TAILGATE_THICKNESS,
    length: CAR_RECIPE_HANDLE.length,
    rides: "tailgate",
  });
  builder.affordance({
    id: "bed",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, floor, middle),
    ),
    extent: null,
    width: inner,
    depth: length,
  });
}

/** The tailgate's thickness, metres. */
const TAILGATE_THICKNESS: number = 0.04;
