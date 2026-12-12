import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeStageBayonet } from "../../weapons/AutoMovieArchetypeStageBayonet";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { LONG_GUN_NAMES } from "../stage-mechanisms/LONG_GUN_NAMES";
import { STAGE_BAYONET_ESTIMATES } from "./STAGE_BAYONET_ESTIMATES";
import { STAGE_BAYONET_MASS } from "./STAGE_BAYONET_MASS";
import { refuseStageBayonet } from "./refuseStageBayonet";

/** Fit an inert socket bayonet to a separately generated musket's muzzle. */
export function createStageBayonetArchetype(
  params: AutoMovieArchetypeStageBayonet.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageBayonet.Affordance,
  AutoMovieArchetypeStageBayonet.Dimension
> {
  const { gun, id = "stageBayonet" }: AutoMovieArchetypeStageBayonet.IParams =
    params;
  const errors: IAutoMovieArchetypeError[] = [];
  if (id === gun?.id)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "stageBayonet",
      axis: "id",
      value: id,
      feasible: null,
      reason: "the fitted prop and display model share a scene identity",
      fix: "give the attached prop its own scene id",
    }));
  if (gun?.archetype !== "longGun" || gun.name !== LONG_GUN_NAMES.musket) {
    errors.push(refuseStageBayonet(gun?.id));
    return refusedArchetypeConstruction(errors);
  }
  const barrel: IAutoMovieModelPart | undefined = gun.parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === "barrel",
  );
  const shape: IAutoMovieModelPart["geometry"] | undefined = barrel?.geometry;
  if (
    shape?.type !== "primitive" ||
    (shape.shape.type !== "capsule" && shape.shape.type !== "cylinder") ||
    !(Number.isFinite(shape.shape.radius) && shape.shape.radius > 0)
  ) {
    errors.push(refuseStageBayonet(gun.id));
    return refusedArchetypeConstruction(errors);
  }
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const bore: number = shape.shape.radius + STAGE_BAYONET_ESTIMATES.gap;
  const outer: number = bore + STAGE_BAYONET_ESTIMATES.wall;
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStageBayonet.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stageBayonet",
      { blade: "m", socket: "m", bore: "m" },
      undefined,
    );
  draw.derive("blade", STAGE_BAYONET_ESTIMATES.blade);
  draw.derive("socket", STAGE_BAYONET_ESTIMATES.socket);
  draw.derive("bore", 2 * bore);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStageBayonet.Affordance,
    AutoMovieArchetypeStageBayonet.Dimension
  > = new AutoMovieArchetypeBuilder({
    id,
    name: "socket bayonet stage prop",
    material: "foam",
    draw,
  });

  // Four wall slabs stand for the open tube so its bore stays clear for the muzzle.
  for (const [side, x, z] of [
    ["left", bore + STAGE_BAYONET_ESTIMATES.wall / 2, -STAGE_BAYONET_ESTIMATES.crank],
    ["right", -bore - STAGE_BAYONET_ESTIMATES.wall / 2, -STAGE_BAYONET_ESTIMATES.crank],
    ["upper", 0, -STAGE_BAYONET_ESTIMATES.crank - bore - STAGE_BAYONET_ESTIMATES.wall / 2],
    ["lower", 0, -STAGE_BAYONET_ESTIMATES.crank + bore + STAGE_BAYONET_ESTIMATES.wall / 2],
  ] as const)
    builder.box(
      `socket-${side}`,
      x === 0
        ? AutoMovieEngineVector3.create(
            2 * outer,
            STAGE_BAYONET_ESTIMATES.socket,
            STAGE_BAYONET_ESTIMATES.wall,
          )
        : AutoMovieEngineVector3.create(
            STAGE_BAYONET_ESTIMATES.wall,
            STAGE_BAYONET_ESTIMATES.socket,
            2 * outer,
          ),
      AutoMovieEngineVector3.create(x, -STAGE_BAYONET_ESTIMATES.socket / 2, z),
      { color: "#8d9096" },
    );
  builder.box(
    "crank",
    AutoMovieEngineVector3.create(
      STAGE_BAYONET_ESTIMATES.width / 2,
      0.02,
      STAGE_BAYONET_ESTIMATES.crank,
    ),
    AutoMovieEngineVector3.create(0, -0.01, -STAGE_BAYONET_ESTIMATES.crank / 2),
    {
      color: "#8d9096",
    },
  );
  builder.convex(
    "blade",
    [
      AutoMovieEngineVector3.create(
        -STAGE_BAYONET_ESTIMATES.width / 2,
        0,
        -0.003,
      ),
      AutoMovieEngineVector3.create(
        STAGE_BAYONET_ESTIMATES.width / 2,
        0,
        -0.003,
      ),
      AutoMovieEngineVector3.create(0, 0, 0.006),
      AutoMovieEngineVector3.create(0, STAGE_BAYONET_ESTIMATES.blade, 0),
    ],
    undefined,
    { color: "#c4c7cc" },
  );

  builder.affordance({
    id: "socket",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -STAGE_BAYONET_ESTIMATES.crank),
    ),
    extent: null,
  });
  builder.affordance({
    id: "handle",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        -STAGE_BAYONET_ESTIMATES.socket / 2,
        -STAGE_BAYONET_ESTIMATES.crank,
      ),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * outer,
    length: STAGE_BAYONET_ESTIMATES.socket,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, STAGE_BAYONET_ESTIMATES.blade, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(STAGE_BAYONET_MASS) };
}
