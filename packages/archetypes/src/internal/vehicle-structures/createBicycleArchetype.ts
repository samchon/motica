import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeBicycle } from "../../vehicles/AutoMovieArchetypeBicycle";
import { UP } from "../world-axes/UP";
import { BICYCLE_BANDS } from "./BICYCLE_BANDS";
import { BICYCLE_CHAINSTAY } from "./BICYCLE_CHAINSTAY";
import { BICYCLE_PEDAL } from "./BICYCLE_PEDAL";
import { BICYCLE_SADDLE } from "./BICYCLE_SADDLE";
import { BICYCLE_STEM_RISE } from "./BICYCLE_STEM_RISE";
import { BICYCLE_UNITS } from "./BICYCLE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A bicycle: two wheels, a frame, a saddle, handlebars, and a crank with its
 * two pedals.
 *
 * @param params Any free dimension fixed to a value inside its band.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The bicycle.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createBicycleArchetype(
  params: AutoMovieArchetypeBicycle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBicycle.Affordance,
  AutoMovieArchetypeBicycle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBicycle.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBicycle.Dimension>(
      "bicycle",
      BICYCLE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeBicycle.Dimension, number> =
    draw.dimensions(BICYCLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBicycle.Affordance,
    AutoMovieArchetypeBicycle.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "bicycle",
    draw,
  });
  const radius: number = d.wheelDiameter / 2;
  const tube: number = 0.016;
  const steel: string = "#b8412f";

  // The frame's points: bottom bracket, the two axles, the saddle's top and the head of the fork.
  const bracket: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.bottomBracket,
    0,
  );
  const rear: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    radius,
    -Math.sqrt(
      BICYCLE_CHAINSTAY * BICYCLE_CHAINSTAY -
        (radius - d.bottomBracket) ** 2,
    ),
  );
  const angle: number = d.seatAngle * AutoMovieArchetypeUnits.DEGREE;
  const saddle: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.bottomBracket + d.saddleHeight * Math.sin(angle),
    -d.saddleHeight * Math.cos(angle),
  );
  // The reach runs from the saddle's front, half its length ahead of its middle.
  const bars: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    saddle.y,
    saddle.z + BICYCLE_SADDLE / 2 + d.reach,
  );
  // The stem climbs from the head of the fork, on the steering axis, to the
  // bars at `BICYCLE_STEM_RISE` from the axis's forward normal (0, cos, sin).
  const steer: number = d.headAngle * AutoMovieArchetypeUnits.DEGREE;
  const sin: number = Math.sin(steer);
  const cos: number = Math.cos(steer);
  const rise: number =
    (90 - d.headAngle + BICYCLE_STEM_RISE) *
    AutoMovieArchetypeUnits.DEGREE;
  const head: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    bars.y - d.stem * Math.sin(rise),
    bars.z - d.stem * Math.cos(rise),
  );
  // The front axle lies off the steering axis by the fork's offset,
  // perpendicular to it, at the wheel's radius above the ground: down the axis
  // (0, -sin, cos) by `along`, then forward along its normal (0, cos, sin).
  const along: number = (head.y + d.forkOffset * cos - radius) / sin;
  const fore: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    radius,
    head.z + along * cos + d.forkOffset * sin,
  );

  for (const [end, at] of [
    ["rear", rear],
    ["front", fore],
  ] as const) {
    const wheel: string = `wheel-${end}`;
    const marker: string = `wheel-${end}-marker`;
    builder.rod(
      wheel,
      radius,
      AutoMovieEngineVector3.create(-0.012, at.y, at.z),
      AutoMovieEngineVector3.create(0.012, at.y, at.z),
      {
        color: "#22262b",
        density: 0.2,
        surface: "rubber",
      },
    );
    builder.box(
      marker,
      AutoMovieEngineVector3.create(0.028, radius * 0.76, 0.008),
      AutoMovieEngineVector3.create(0, at.y + radius * 0.45, at.z),
      {
        color: "#8a8d91",
      },
    );
    builder.affordance({
      id: `${end}Spin`,
      kind: "knob",
      frame: AutoMovieArchetypeFrame.facing(
        at,
        AutoMovieEngineVector3.create(1, 0, 0),
        UP,
      ),
      extent: null,
      travel: 360,
      parts: [wheel, marker],
    });
  }
  for (const [name, from, to] of [
    [
      "seat-tube",
      bracket,
      AutoMovieEngineVector3.create(0, saddle.y - 0.03, saddle.z),
    ],
    ["down-tube", bracket, head],
    [
      "top-tube",
      AutoMovieEngineVector3.create(0, saddle.y - 0.1, saddle.z + 0.02),
      head,
    ],
    ["chain-stay", bracket, rear],
    [
      "seat-stay",
      AutoMovieEngineVector3.create(0, saddle.y - 0.1, saddle.z + 0.02),
      rear,
    ],
    ["fork", head, fore],
    ["stem", head, bars],
  ] as const)
    builder.rod(name, tube, from, to, { color: steel });
  builder.box(
    "saddle",
    AutoMovieEngineVector3.create(d.saddleWidth, 0.03, BICYCLE_SADDLE),
    AutoMovieEngineVector3.create(0, saddle.y - 0.015, saddle.z),
    { color: "#22262b" },
  );
  builder.affordance({
    id: "saddle",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        saddle.y,
        saddle.z + BICYCLE_SADDLE / 2,
      ),
    ),
    extent: null,
    depth: BICYCLE_SADDLE,
    width: d.saddleWidth,
    astride: true,
    // The rider's feet rest on the two pedals the crank carries.
    footrests: { left: "leftPedal", right: "rightPedal" },
  });

  // The handlebar and a grip at each end, taken from above.
  const grip: number = d.gripDiameter / 2;
  builder.rod(
    "handlebar",
    grip,
    AutoMovieEngineVector3.create(-d.handlebarWidth / 2, bars.y, bars.z),
    AutoMovieEngineVector3.create(d.handlebarWidth / 2, bars.y, bars.z),
    { color: "#55595f" },
  );
  for (const [id, sign] of [
    ["leftGrip", 1],
    ["rightGrip", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(
          sign * (d.handlebarWidth / 2 - 0.06),
          bars.y,
          bars.z,
        ),
      ),
      extent: null,
      grip: "power",
      aperture: d.gripDiameter,
      length: 0.12,
    });

  // The crank: both arms on one axle, the left one up at rest, and a level pedal at the end of each.
  const half: number = d.stance / 2;
  builder.rod(
    "crank-left",
    0.01,
    AutoMovieEngineVector3.create(half, bracket.y, 0),
    AutoMovieEngineVector3.create(half, bracket.y + d.crank, 0),
    { color: "#8a8d91" },
  );
  builder.rod(
    "crank-right",
    0.01,
    AutoMovieEngineVector3.create(-half, bracket.y, 0),
    AutoMovieEngineVector3.create(-half, bracket.y - d.crank, 0),
    { color: "#8a8d91" },
  );
  builder.affordance({
    id: "crank",
    kind: "crank",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(half, bracket.y, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      UP,
    ),
    extent: null,
    radius: d.crank,
    parts: ["crank-left", "crank-right"],
  });
  for (const [id, sign] of [
    ["leftPedal", 1],
    ["rightPedal", -1],
  ] as const) {
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      sign * (half + BICYCLE_PEDAL.width / 2),
      bracket.y + sign * d.crank,
      0,
    );
    builder.box(
      `pedal-${sign === 1 ? "left" : "right"}`,
      AutoMovieEngineVector3.create(
        BICYCLE_PEDAL.width,
        0.02,
        BICYCLE_PEDAL.depth,
      ),
      AutoMovieEngineVector3.create(at.x, at.y - 0.01, at.z),
      { color: "#22262b" },
    );
    builder.affordance({
      id,
      kind: "pedal",
      frame: AutoMovieArchetypeFrame.upright(at),
      extent: null,
      width: BICYCLE_PEDAL.width,
      depth: BICYCLE_PEDAL.depth,
      parts: [`pedal-${sign === 1 ? "left" : "right"}`],
      rides: "crank",
    });
  }
  return { success: true, value: builder.build(d.mass, { rests: "rubber", ground: "asphalt" }) };
}
