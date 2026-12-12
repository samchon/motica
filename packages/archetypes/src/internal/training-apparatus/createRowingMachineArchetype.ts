import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeRowingMachine } from "../../gym/AutoMovieArchetypeRowingMachine";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IRowingMachineLegs } from "./IRowingMachineLegs";
import { ROWING_MACHINE_BANDS } from "./ROWING_MACHINE_BANDS";
import { ROWING_MACHINE_GRIP } from "./ROWING_MACHINE_GRIP";
import { ROWING_MACHINE_LEGS } from "./ROWING_MACHINE_LEGS";
import { ROWING_MACHINE_PLATE } from "./ROWING_MACHINE_PLATE";
import { ROWING_MACHINE_RAIL } from "./ROWING_MACHINE_RAIL";
import { ROWING_MACHINE_REACH } from "./ROWING_MACHINE_REACH";
import { ROWING_MACHINE_SEAT } from "./ROWING_MACHINE_SEAT";
import { ROWING_MACHINE_TILT } from "./ROWING_MACHINE_TILT";
import { ROWING_MACHINE_UNITS } from "./ROWING_MACHINE_UNITS";

/**
 * A rowing machine (an ergometer): a monorail with a sliding seat, a flywheel
 * at the front, two foot stretchers and a handle on its chain.
 */
export function createRowingMachineArchetype(
  params: AutoMovieArchetypeRowingMachine.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRowingMachine.Affordance,
  AutoMovieArchetypeRowingMachine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRowingMachine.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRowingMachine.Dimension>(
      "rowingMachine",
      ROWING_MACHINE_UNITS,
      seed,
      params,
      errors,
    );
  const legs: IRowingMachineLegs = draw.model(
    "legs",
    params.legs,
    ROWING_MACHINE_LEGS,
  );
  const d: Record<AutoMovieArchetypeRowingMachine.Dimension, number> = {
    ...draw.dimensions(ROWING_MACHINE_BANDS),
    ...legs.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRowingMachine.Affordance,
    AutoMovieArchetypeRowingMachine.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `rowing machine on ${legs.name} legs`,
    draw,
  });
  const front: number = d.length / 2;
  const top: number =
    d.seatHeight - ROWING_MACHINE_SEAT.thick;
  // The rail at the seat's underside, on a foot at each end.
  builder.box(
    "rail",
    AutoMovieEngineVector3.create(
      ROWING_MACHINE_RAIL,
      ROWING_MACHINE_RAIL,
      d.length,
    ),
    AutoMovieEngineVector3.create(0, top - ROWING_MACHINE_RAIL / 2, 0),
    {
      color: "#2c2f33",
    },
  );
  builder.box(
    "rearFoot",
    AutoMovieEngineVector3.create(d.width, top - ROWING_MACHINE_RAIL, 0.06),
    AutoMovieEngineVector3.create(
      0,
      (top - ROWING_MACHINE_RAIL) / 2,
      -front + 0.03,
    ),
    {
      color: "#2c2f33",
    },
  );
  builder.box(
    "frontFoot",
    AutoMovieEngineVector3.create(d.width, top - ROWING_MACHINE_RAIL, 0.06),
    AutoMovieEngineVector3.create(
      0,
      (top - ROWING_MACHINE_RAIL) / 2,
      front - 0.03,
    ),
    {
      color: "#2c2f33",
    },
  );
  // The seat at its place nearest the feet.
  const sit: number = front - ROWING_MACHINE_REACH;
  builder.box(
    "seat",
    AutoMovieEngineVector3.create(
      ROWING_MACHINE_SEAT.width,
      ROWING_MACHINE_SEAT.thick,
      ROWING_MACHINE_SEAT.depth,
    ),
    AutoMovieEngineVector3.create(
      0,
      top + ROWING_MACHINE_SEAT.thick / 2,
      sit - ROWING_MACHINE_SEAT.depth / 2,
    ),
    {
      color: "#1d1f22",
    },
  );
  builder.affordance({
    id: "seatTravel",
    kind: "slider",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.seatHeight, sit),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
    ),
    extent: null,
    travel: d.length - ROWING_MACHINE_REACH - ROWING_MACHINE_SEAT.depth,
    parts: ["seat"],
  });
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.seatHeight, sit),
    ),
    extent: null,
    depth: ROWING_MACHINE_SEAT.depth,
    width: ROWING_MACHINE_SEAT.width,
    rides: "seatTravel",
    workingSeat: true,
    // The rower's feet rest on the two stretcher plates.
    footrests: { left: "leftFoot", right: "rightFoot" },
  });
  // The flywheel's housing over the front foot.
  builder.box(
    "flywheel",
    AutoMovieEngineVector3.create(0.5, 0.5, 0.3),
    AutoMovieEngineVector3.create(0, top + 0.25, front - 0.15),
    {
      color: "#3a3d42",
    },
  );
  const stretch: number = front - 0.35;
  const normal: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    Math.sin(
      ROWING_MACHINE_TILT * AutoMovieArchetypeUnits.DEGREE,
    ),
    -Math.cos(
      ROWING_MACHINE_TILT * AutoMovieArchetypeUnits.DEGREE,
    ),
  );
  for (const [id, sign] of [
    ["leftFoot", 1],
    ["rightFoot", -1],
  ] as const) {
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      (sign * ROWING_MACHINE_PLATE.width) / 2 + sign * 0.02,
      top +
        (ROWING_MACHINE_PLATE.height / 2) *
          Math.cos(
            ROWING_MACHINE_TILT *
              AutoMovieArchetypeUnits.DEGREE,
          ),
      stretch +
        (ROWING_MACHINE_PLATE.height / 2) *
          Math.sin(
            ROWING_MACHINE_TILT *
              AutoMovieArchetypeUnits.DEGREE,
          ),
    );
    builder.box(
      `${id}Plate`,
      AutoMovieEngineVector3.create(
        ROWING_MACHINE_PLATE.width,
        ROWING_MACHINE_PLATE.height,
        0.02,
      ),
      centre,
      {
        color: "#55595f",
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineVector3.create(1, 0, 0),
)(
          ROWING_MACHINE_TILT,
        ),
      },
    );
    builder.affordance({
      id,
      kind: "pedal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.add(
          centre,
          AutoMovieEngineVector3.scale(normal, 0.01),
        ),
        normal,
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width: ROWING_MACHINE_PLATE.width,
      depth: ROWING_MACHINE_PLATE.height,
    });
  }
  const held: number = top + 0.35;
  builder.rod(
    "handle",
    ROWING_MACHINE_GRIP / 2,
    AutoMovieEngineVector3.create(-d.handleWidth / 2, held, front - 0.32),
    AutoMovieEngineVector3.create(d.handleWidth / 2, held, front - 0.32),
    {
      color: "#1d1f22",
    },
  );
  builder.affordance({
    id: "handleTravel",
    kind: "slider",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, held, front - 0.32),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
    ),
    extent: null,
    travel: d.length - 0.32,
    parts: ["handle"],
  });
  builder.affordance({
    id: "handle",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, held, front - 0.32),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: ROWING_MACHINE_GRIP,
    length: d.handleWidth,
    rides: "handleTravel",
  });
  for (const [id, sign] of [["leftGrip", 1], ["rightGrip", -1]] as const)
    builder.affordance({
      id,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(sign * d.handleWidth / 4, held, front - 0.32),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: ROWING_MACHINE_GRIP,
      length: d.handleWidth / 2,
      rides: "handleTravel",
    });
  return { success: true, value: builder.build(d.mass) };
}
