import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWoodenDummy } from "../../gym/AutoMovieArchetypeWoodenDummy";
import { WOODEN_DUMMY_BANDS } from "./WOODEN_DUMMY_BANDS";
import { WOODEN_DUMMY_MIDDLE_TO_LEG } from "./WOODEN_DUMMY_MIDDLE_TO_LEG";
import { WOODEN_DUMMY_UNITS } from "./WOODEN_DUMMY_UNITS";
import { WOODEN_DUMMY_UPPER_TO_MIDDLE } from "./WOODEN_DUMMY_UPPER_TO_MIDDLE";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A wing chun wooden dummy: an upright trunk with two upper arms, a middle arm
 * below them and one leg angled down to the floor, all toward `+Z`.
 */
export function createWoodenDummyArchetype(
  params: AutoMovieArchetypeWoodenDummy.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWoodenDummy.Affordance,
  AutoMovieArchetypeWoodenDummy.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWoodenDummy.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWoodenDummy.Dimension>(
      "woodenDummy",
      WOODEN_DUMMY_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeWoodenDummy.Dimension, number> =
    draw.dimensions(WOODEN_DUMMY_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWoodenDummy.Affordance,
    AutoMovieArchetypeWoodenDummy.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "wooden dummy",
    draw,
  });
  const radius: number = d.diameter / 2;
  const arm: number = 0.025;
  const upper: number = d.shoulder;
  const middle: number =
    upper - WOODEN_DUMMY_UPPER_TO_MIDDLE;
  const knee: number = middle - WOODEN_DUMMY_MIDDLE_TO_LEG;
  const top: number = Math.max(upper + 0.15, knee + d.height);
  const bottom: number = top - d.height;
  const color: string = "#7a4a26";
  builder.rod(
    "trunk",
    radius,
    AutoMovieEngineVector3.create(0, bottom, 0),
    AutoMovieEngineVector3.create(0, top, 0),
    { color },
  );
  const reach: number = radius + d.arm;
  for (const [name, x] of [
    ["armLeft", 0.06],
    ["armRight", -0.06],
  ] as const)
    builder.rod(
      name,
      arm,
      AutoMovieEngineVector3.create(x, upper, 0),
      AutoMovieEngineVector3.create(x * 2, upper, reach),
      { color },
    );
  builder.rod(
    "armMiddle",
    arm,
    AutoMovieEngineVector3.create(0, middle, 0),
    AutoMovieEngineVector3.create(0, middle, reach),
    {
      color,
    },
  );
  // The leg leaves the trunk level, then bends down to the floor.
  const legEnd: number = radius + d.leg;
  builder.rod(
    "legUpper",
    arm * 1.4,
    AutoMovieEngineVector3.create(0, knee, 0),
    AutoMovieEngineVector3.create(0, knee, 0.55 * legEnd),
    {
      color,
    },
  );
  // The lower leg runs from the bend toward the floor point and stops short
  // along that line by r dz / dy, so its flat end's rim, not its axis, meets
  // the floor.
  const bend: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, knee, 0.55 * legEnd);
  const floor: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, 0, legEnd);
  const shin: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.subtract(floor, bend);
  builder.rod(
    "legLower",
    arm * 1.4,
    bend,
    AutoMovieEngineVector3.subtract(
      floor,
      AutoMovieEngineVector3.scale(
        shin,
        (arm * 1.4 * shin.z) / knee / AutoMovieEngineVector3.length(shin),
      ),
    ),
    {
      color,
    },
  );

  function face(
    id: AutoMovieArchetypeWoodenDummy.Affordance,
    point: ReturnType<typeof AutoMovieEngineVector3.create>,
    normal: ReturnType<typeof AutoMovieEngineVector3.create>,
    width: number,
  ): void {
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        point,
        normal,
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width,
      depth: width,
    });
  }
  face(
    "trunk",
    AutoMovieEngineVector3.create(0, (upper + middle) / 2, radius),
    AutoMovieEngineVector3.create(0, 0, 1),
    d.diameter,
  );
  face(
    "armLeft",
    AutoMovieEngineVector3.create(0.12, upper + arm, reach - 0.05),
    AutoMovieEngineVector3.create(0, 1, 0),
    2 * arm,
  );
  face(
    "armRight",
    AutoMovieEngineVector3.create(-0.12, upper + arm, reach - 0.05),
    AutoMovieEngineVector3.create(0, 1, 0),
    2 * arm,
  );
  face(
    "armMiddle",
    AutoMovieEngineVector3.create(0, middle + arm, reach - 0.05),
    AutoMovieEngineVector3.create(0, 1, 0),
    2 * arm,
  );
  face(
    "leg",
    AutoMovieEngineVector3.create(0, knee, 0.55 * legEnd + 1.4 * arm),
    AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.create(0, 0.4, 1)),
    2.8 * arm,
  );
  return { success: true, value: builder.build(d.mass) };
}
