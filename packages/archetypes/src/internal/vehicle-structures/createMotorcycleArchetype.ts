import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeMotorcycle } from "../../vehicles/AutoMovieArchetypeMotorcycle";
import type { IMotorcycleModel } from "./IMotorcycleModel";
import { MOTORCYCLE_BANDS } from "./MOTORCYCLE_BANDS";
import { MOTORCYCLE_FORK } from "./MOTORCYCLE_FORK";
import { MOTORCYCLE_MODELS } from "./MOTORCYCLE_MODELS";
import { MOTORCYCLE_PEG } from "./MOTORCYCLE_PEG";
import { MOTORCYCLE_SEAT } from "./MOTORCYCLE_SEAT";
import { MOTORCYCLE_UNITS } from "./MOTORCYCLE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A motorcycle or a step-through scooter.
 *
 * @param params The kind, its read model and any dimension the author fixes.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The machine.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createMotorcycleArchetype(
  params: AutoMovieArchetypeMotorcycle.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMotorcycle.Affordance,
  AutoMovieArchetypeMotorcycle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMotorcycle.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeMotorcycle.Dimension>(
      "motorcycle",
      MOTORCYCLE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeMotorcycle.Kind = params.kind;
  // One read machine of the kind, its figures laid over the dimensions no maker states.
  if (!Object.hasOwn(MOTORCYCLE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, MOTORCYCLE_BANDS);
  const model: IMotorcycleModel =draw.model<AutoMovieArchetypeMotorcycle.Model>(
    "model",
    params.model,
    MOTORCYCLE_MODELS[kind],
  );
  const drawn: Partial<
    Record<AutoMovieArchetypeMotorcycle.Dimension, number>
  > = {
    ...draw.dimensions(
      MOTORCYCLE_BANDS[kind],
      MOTORCYCLE_BANDS,
    ),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  function need(name: AutoMovieArchetypeMotorcycle.Dimension): number {
    const value: number | undefined = drawn[name];
    if (value === undefined)
      throw new Error(`motorcycle: no band or model figure gives ${name}`);
    return value;
  }
  const d: Record<AutoMovieArchetypeMotorcycle.Dimension, number> = {
    seatHeight: need("seatHeight"),
    wheelbase: need("wheelbase"),
    width: need("width"),
    wheelDiameter: need("wheelDiameter"),
    frontWheelDiameter: need("frontWheelDiameter"),
    gripDiameter: need("gripDiameter"),
    footrestHeight: need("footrestHeight"),
    mass: need("mass"),
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeMotorcycle.Affordance,
    AutoMovieArchetypeMotorcycle.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: kind,
    draw,
  });
  const radius: number = d.wheelDiameter / 2;
  const nose: number = d.frontWheelDiameter / 2;
  const half: number = d.wheelbase / 2;
  for (const [name, r, z] of [
    ["wheel-front", nose, half],
    ["wheel-rear", radius, -half],
  ] as const)
    builder.rod(
      name,
      r,
      AutoMovieEngineVector3.create(-0.05, r, z),
      AutoMovieEngineVector3.create(0.05, r, z),
      {
        color: "#22262b",
        surface: "rubber",
      },
    );

  // The seat is behind the middle, and a scooter's floorboard ahead of it.
  const seat: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.seatHeight,
    -half * 0.35,
  );
  const board: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.footrestHeight,
    seat.z + 0.45,
  );

  // The body under the seat: a motorcycle's fills the frame between the wheels down to the rear axle, or lower to the foot pegs' underside where the pegs hang below the axle, so each peg's inner end stays on the frame; a scooter's stops at the floorboard's rear edge and comes down to its underside, so the space over the board is open.
  const rear: number = -0.05 - d.wheelbase * 0.35;
  const front: number =
    kind === "scooter" ? board.z - 0.2 : -0.05 + d.wheelbase * 0.35;
  const under: number =
    kind === "scooter"
      ? board.y - 0.03
      : Math.min(radius, d.footrestHeight - 2 * MOTORCYCLE_PEG);
  const top: number = d.seatHeight - 0.06;
  builder.box(
    "body",
    AutoMovieEngineVector3.create(0.3, top - under, front - rear),
    AutoMovieEngineVector3.create(0, (top + under) / 2, (front + rear) / 2),
    { color: "#a33a2c" },
  );
  builder.rod(
    "fork",
    0.025,
    AutoMovieEngineVector3.create(0, nose, half),
    AutoMovieEngineVector3.create(
      0,
      d.seatHeight + MOTORCYCLE_FORK.rise,
      half - MOTORCYCLE_FORK.back,
    ),
    { color: "#8a8d91" },
  );

  // The seat on the body, and the handlebar above the fork.
  builder.box(
    "seat",
    AutoMovieEngineVector3.create(
      MOTORCYCLE_SEAT.width,
      0.06,
      MOTORCYCLE_SEAT.depth,
    ),
    AutoMovieEngineVector3.create(0, seat.y - 0.03, seat.z),
    { color: "#22262b" },
  );
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        seat.y,
        seat.z + MOTORCYCLE_SEAT.depth / 2,
      ),
    ),
    extent: null,
    depth: MOTORCYCLE_SEAT.depth,
    width: MOTORCYCLE_SEAT.width,

    // A scooter is sat on with the legs ahead on its floorboard.
    astride: kind === "motorcycle",
    // Each foot on its own side of a scooter's floorboard, or on its peg.
    footrests:
      kind === "scooter"
        ? { left: "leftFloorboard", right: "rightFloorboard" }
        : { left: "leftFootrest", right: "rightFootrest" },
  });
  const bar: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.seatHeight + 0.22,
    half - 0.32,
  );
  builder.rod(
    "handlebar",
    d.gripDiameter / 2,
    AutoMovieEngineVector3.create(-d.width / 2, bar.y, bar.z),
    AutoMovieEngineVector3.create(d.width / 2, bar.y, bar.z),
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
          sign * (d.width / 2 - 0.06),
          bar.y,
          bar.z,
        ),
      ),
      extent: null,
      grip: "power",
      aperture: d.gripDiameter,
      length: 0.12,
    });

  // Where the feet rest: a peg under each thigh, or the floorboard ahead of the seat.
  if (kind === "scooter") {
    builder.box(
      "floorboard",
      AutoMovieEngineVector3.create(0.4, 0.03, 0.4),
      AutoMovieEngineVector3.create(0, board.y - 0.015, board.z),
      { color: "#55595f" },
    );

    // The front shield: a thin upright panel on the board's front edge, from the board's underside to under the handlebar. Its thickness and height are picture only.
    const crown: number = d.seatHeight + 0.1;
    builder.box(
      "shield",
      AutoMovieEngineVector3.create(0.4, crown - under, 0.04),
      AutoMovieEngineVector3.create(0, (crown + under) / 2, board.z + 0.2),
      { color: "#a33a2c" },
    );
    builder.affordance({
      id: "floorboard",
      kind: "pedal",
      frame: AutoMovieArchetypeFrame.upright(board),
      extent: null,
      width: 0.4,
      depth: 0.4,
    });
    for (const [id, sign] of [
      ["leftFloorboard", 1],
      ["rightFloorboard", -1],
    ] as const)
      builder.affordance({
        id,
        kind: "surface",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(sign * 0.1, board.y, board.z),
        ),
        extent: null,
      });
  } else
    for (const [id, sign] of [
      ["leftFootrest", 1],
      ["rightFootrest", -1],
    ] as const) {
      const peg: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        sign * 0.25,
        d.footrestHeight,
        seat.z + 0.05,
      );
      builder.rod(
        `peg-${sign === 1 ? "left" : "right"}`,
        MOTORCYCLE_PEG,
        AutoMovieEngineVector3.create(
          sign * 0.15,
          peg.y - MOTORCYCLE_PEG,
          peg.z,
        ),
        AutoMovieEngineVector3.create(
          sign * 0.3,
          peg.y - MOTORCYCLE_PEG,
          peg.z,
        ),
        { color: "#55595f" },
      );
      builder.affordance({
        id,
        kind: "pedal",
        frame: AutoMovieArchetypeFrame.upright(peg),
        extent: null,
        width: 0.1,
        depth: 0.03,
      });
    }
  return { success: true, value: builder.build(d.mass, { rests: "rubber", ground: "asphalt" }) };
}
