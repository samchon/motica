import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypePoolEdge } from "../../sport/AutoMovieArchetypePoolEdge";
import type { IPoolEdgeCentre } from "./IPoolEdgeCentre";
import { POOL_EDGE_BANDS } from "./POOL_EDGE_BANDS";
import { POOL_EDGE_ESTIMATES } from "./POOL_EDGE_ESTIMATES";
import { POOL_EDGE_UNITS } from "./POOL_EDGE_UNITS";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build a pool end-wall segment and its deck and water contacts. */
export function createPoolEdgeArchetype(
  params: AutoMovieArchetypePoolEdge.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePoolEdge.Affordance,
  AutoMovieArchetypePoolEdge.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePoolEdge.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypePoolEdge.Dimension>(
      "poolEdge",
      POOL_EDGE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypePoolEdge.Kind = params.kind;
  if (!Object.hasOwn(POOL_EDGE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, POOL_EDGE_BANDS);
  const d: Partial<Record<AutoMovieArchetypePoolEdge.Dimension, number>> =
    draw.dimensions(POOL_EDGE_BANDS[kind], POOL_EDGE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypePoolEdge.Affordance,
    AutoMovieArchetypePoolEdge.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "stone",
    id: params.id,
    name: kind === "deckEdge" ? "pool edge" : "starting platform",
    draw,
  });
  const width: number = d.width!;
  const water: number = -d.freeboard!;
  const floor: number = water - d.poolDepth!;

  // The wall from the deck down to the pool's floor, the deck running back from its edge.
  builder.box(
    "wall",
    AutoMovieEngineVector3.create(width, -floor, POOL_EDGE_ESTIMATES.deck),
    AutoMovieEngineVector3.create(0, floor / 2, -POOL_EDGE_ESTIMATES.deck / 2),
    {
      color: "#d9dcd6",
    },
  );
  const ledge: number = water - d.ledgeDepth!;
  builder.box(
    "rest-ledge",
    AutoMovieEngineVector3.create(
      width,
      POOL_EDGE_ESTIMATES.ledge,
      d.ledgeWidth!,
    ),
    AutoMovieEngineVector3.create(
      0,
      ledge - POOL_EDGE_ESTIMATES.ledge / 2,
      d.ledgeWidth! / 2,
    ),
    { color: "#d9dcd6" },
  );
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width,
  });
  builder.affordance({
    id: "deckFace",
    kind: "surface",
    materialPart: "wall",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -POOL_EDGE_ESTIMATES.deck / 2),
    ),
    extent: null,
    width,
    depth: POOL_EDGE_ESTIMATES.deck,
  });
  builder.affordance({
    id: "wall",
    kind: "surface",
    materialPart: "wall",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, floor / 2, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: -floor,
  });
  builder.affordance({
    id: "edge",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: width,
  });
  builder.affordance({
    id: "water",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, water, 0),
    ),
    extent: null,
    width,
  });
  builder.affordance({
    id: "restLedge",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, ledge, d.ledgeWidth!),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: width,
  });
  if (kind === "deckEdge") return { success: true, value: builder.build(d.mass!) };

  // The platform: a pedestal set back from the wall's line, the top slab over it sloping down toward the water, its front on the wall's line. The pedestal's level top meets the slab's underside at its own middle, so the slab neither floats over it nor is pierced by it: the slope moves the underside by less than the slab's thickness across the pedestal.
  const size: number = d.platformSize!;
  const top: number = water + d.platformHeight!;
  const slope: number = d.slope! * AutoMovieArchetypeUnits.DEGREE;
  const pedestal: number =
    top +
    (Math.tan(slope) * POOL_EDGE_ESTIMATES.recess) / 2 -
    POOL_EDGE_ESTIMATES.slab / Math.cos(slope);
  builder.box(
    "pedestal",
    AutoMovieEngineVector3.create(
      size,
      pedestal,
      size - POOL_EDGE_ESTIMATES.recess,
    ),
    AutoMovieEngineVector3.create(
      0,
      pedestal / 2,
      -(size + POOL_EDGE_ESTIMATES.recess) / 2,
    ),
    { color: "#e7e9ec" },
  );
  const centre: IPoolEdgeCentre = {
    y:
      top - (POOL_EDGE_ESTIMATES.slab / 2) * Math.cos(slope),
    z:
      -size / 2 -
      (POOL_EDGE_ESTIMATES.slab / 2) * Math.sin(slope),
  };
  builder.box(
    "top",
    AutoMovieEngineVector3.create(
      size,
      POOL_EDGE_ESTIMATES.slab,
      size,
    ),
    AutoMovieEngineVector3.create(0, centre.y, centre.z),
    {
      color: "#3a6ea5",
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.create(1, 0, 0),
)(
        d.slope!,
      ),
    },
  );
  const normal: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, Math.cos(slope), Math.sin(slope));
  builder.affordance({
    id: "platform",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top, -size / 2),
      normal,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: size,
    depth: size,
  });
  const grip: number = water + d.gripHeight!;
  builder.rod(
    "backstroke-grip",
    POOL_EDGE_ESTIMATES.grip / 2,
    AutoMovieEngineVector3.create(
      -size / 2,
      grip,
      -POOL_EDGE_ESTIMATES.grip / 2,
    ),
    AutoMovieEngineVector3.create(
      size / 2,
      grip,
      -POOL_EDGE_ESTIMATES.grip / 2,
    ),
    { color: "#b9bec4" },
  );
  builder.affordance({
    id: "backstrokeGrip",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, grip, -POOL_EDGE_ESTIMATES.grip / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    length: size,
  });
  builder.affordance({
    id: "front",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        top - (size / 2) * Math.sin(slope),
        -(size / 2) * (1 - Math.cos(slope)),
      ),
      normal,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: size,
  });
  return { success: true, value: builder.build(d.mass!) };
}
