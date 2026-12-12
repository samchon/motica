import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePourVessel } from "../../props/AutoMovieArchetypePourVessel";
import type { IPourVesselSection } from "./IPourVesselSection";
import { POUR_VESSEL_BANDS } from "./POUR_VESSEL_BANDS";
import { POUR_VESSEL_SIDES } from "./POUR_VESSEL_SIDES";
import { POUR_VESSEL_UNITS } from "./POUR_VESSEL_UNITS";
import type { PourVesselAffordance } from "./PourVesselAffordance";
import type { PourVesselDimension } from "./PourVesselDimension";
import { pourVesselSection } from "./pourVesselSection";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build a rigid, empty ceramic serving cup or pouring pitcher. */
export function createPourVesselArchetype(
  params: AutoMovieArchetypePourVessel.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<PourVesselAffordance, PourVesselDimension> {
  const kind: AutoMovieArchetypePourVessel.Kind = params.kind;
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<PourVesselDimension> =
    new AutoMovieArchetypeDrawSession(
      "pourVessel",
      POUR_VESSEL_UNITS,
      seed,
      params,
      errors,
    );
  if (!Object.hasOwn(POUR_VESSEL_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, POUR_VESSEL_BANDS);
  const { height, diameter, mass }: Record<PourVesselDimension, number> =
    draw.dimensions(POUR_VESSEL_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const pitcher: boolean = kind === "pitcher";
  const builder: AutoMovieArchetypeBuilder<PourVesselAffordance, PourVesselDimension> =
    new AutoMovieArchetypeBuilder({
      material: "ceramic",
      id: params.id,
      name: pitcher ? "pouring pitcher" : "serving cup",
      draw,
    });

  // The same lower outline makes the floor perimeter and the join with the wall.
  const radius: number = diameter / 2;
  const baseRadius: number = radius * 0.9;
  const wall: number = pitcher ? 0.006 : 0.0045;
  const floorHeight: number = pitcher ? 0.009 : 0.005;
  const base: IPourVesselSection = pourVesselSection(
    baseRadius,
    wall,
    floorHeight,
    0,
  );
  const rim: IPourVesselSection = pourVesselSection(
    radius,
    wall,
    height,
    pitcher ? radius * 0.32 : 0,
  );
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 0, 0);
  const color: string = pitcher ? "#7ca396" : "#ece2c9";
  builder.convex(
    "floor",
    [
      ...base.outer,
      ...base.outer.map(
        (point: IAutoMovieVector3): IAutoMovieVector3 => ({
          ...point,
          y: 0,
        }),
      ),
    ],
    origin,
    { color },
  );
  for (let i: number = 0; i < POUR_VESSEL_SIDES; ++i) {
    const next: number = (i + 1) % POUR_VESSEL_SIDES;
    builder.convex(
      `wall-${i}`,
      [
        base.outer[i]!,
        base.outer[next]!,
        base.inner[i]!,
        base.inner[next]!,
        rim.outer[i]!,
        rim.outer[next]!,
        rim.inner[i]!,
        rim.inner[next]!,
      ],
      origin,
      { color },
    );
  }

  // Mount each stub part way into its wall and keep the inner clearance open.
  const bar: number = pitcher ? 0.006 : 0.004;
  const loop: number = pitcher ? 0.066 : 0.034;
  const opening: number = pitcher ? 0.03 : 0.026;
  const center: number = height / 2;
  const low: number = center - loop / 2 - bar;
  const high: number = center + loop / 2 + bar;
  const reach: number = radius + opening + bar;
  for (const mount of [
    { id: "low", height: low },
    { id: "high", height: high },
  ]) {
    const rear: number =
      baseRadius +
      ((radius - baseRadius) * (mount.height - floorHeight)) /
        (height - floorHeight);
    builder.rod(
      `handle-${mount.id}`,
      bar,
      AutoMovieEngineVector3.create(0, mount.height, -rear + wall / 2),
      AutoMovieEngineVector3.create(0, mount.height, -reach),
      { color },
    );
  }
  builder.rod(
    "handle",
    bar,
    AutoMovieEngineVector3.create(0, low, -reach),
    AutoMovieEngineVector3.create(0, high, -reach),
    { color, round: true },
  );
  builder.affordance({
    id: "handle",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, center, -reach),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: 2 * bar,
    length: loop,
  });
  builder.affordance({
    id: "mouth",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "lip",
    kind: "ledge",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      (pitcher ? rim.outer : rim.inner)[0]!,
    ),
    extent: null,
  });
  return { success: true, value: builder.build(mass) };
}
