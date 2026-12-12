import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeFireHydrant } from "../../architecture/AutoMovieArchetypeFireHydrant";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";

/**
 * A ground-standing hydrant with one pumper and two hose socket frames, plus
 * its operating nut.
 */
export function createFireHydrantArchetype(
  params: AutoMovieArchetypeFireHydrant.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFireHydrant.Affordance,
  AutoMovieArchetypeFireHydrant.Dimension
> {
  const admitted = beginStreetFixtureDraw<AutoMovieArchetypeFireHydrant.Affordance>(
    "hydrant",
    "fire hydrant",
    "composite",
    params,
    seed,
    "metal",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const radius: number = d.diameter! / 2;
  const y: number = d.nozzleHeight!;
  const red: string = "#c8102e";
  builder.rod(
    "barrel",
    radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, height - HYDRANT.nut, 0),
    {
      color: red,
    },
  );
  builder.rod(
    "nut",
    HYDRANT.nut / 2,
    AutoMovieEngineVector3.create(0, height - HYDRANT.nut, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    { color: "#8a8d91" },
  );
  const out: number = d.pumperReach!;
  const hose: number = d.hoseReach!;
  builder.rod(
    "pumper",
    HYDRANT.pumper / 2,
    AutoMovieEngineVector3.create(0, y, 0),
    AutoMovieEngineVector3.create(0, y, out),
    {
      color: red,
    },
  );
  for (const [id, sign] of [
    ["hose-left", 1],
    ["hose-right", -1],
  ] as const)
    builder.rod(
      id,
      HYDRANT.hose / 2,
      AutoMovieEngineVector3.create(0, y, 0),
      AutoMovieEngineVector3.create(sign * hose, y, 0),
      {
        color: red,
      },
    );
  builder.affordance({
    id: "pumper",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, y, out),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  for (const [id, sign] of [
    ["hoseLeft", 1],
    ["hoseRight", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(sign * hose, y, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
    });
  builder.affordance({
    id: "nut",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}

/**
 * The shape of HYDRANT.
 */
interface IHydrant {
  /**
   * The `pumper` entry.
   */
  pumper: number;

  /**
   * The `hose` entry.
   */
  hose: number;

  /**
   * The `nut` entry.
   */
  nut: number;
}

/**
 * The Mueller hydrant's nozzle bores, metres: the 4 1/2 in pumper and the 2 1/2
 * in hose nozzles; its 1 1/2 in operating nut.
 */
const HYDRANT: Readonly<IHydrant> = {
  pumper: 4.5 * AutoMovieArchetypeUnits.INCH,
  hose: 2.5 * AutoMovieArchetypeUnits.INCH,
  nut: 1.5 * AutoMovieArchetypeUnits.INCH,
};
