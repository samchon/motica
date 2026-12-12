import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeTrafficCone } from "../../architecture/AutoMovieArchetypeTrafficCone";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";
import type { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";

/** A stepped traffic cone with its top grasp and square base on the pavement. */
export function createTrafficConeArchetype(
  params: Omit<AutoMovieArchetypeTrafficCone.IParams, "model"> & Pick<AutoMovieArchetypeStreetFixture.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTrafficCone.Affordance,
  AutoMovieArchetypeTrafficCone.Dimension
> {
  const admitted = beginStreetFixtureDraw<AutoMovieArchetypeTrafficCone.Affordance>(
    "trafficCone",
    "traffic cone",
    "composite",
    params,
    seed,
    "plastic",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const plate: number = PLATE_RATIO * height;
  const base: number = CONE.base * height;
  builder.box(
    "base",
    AutoMovieEngineVector3.create(base, plate, base),
    AutoMovieEngineVector3.create(0, plate / 2, 0),
    {
      color: "#1d1d1d",
    },
  );
  const foot: number = (CONE.foot * height) / 2;
  const top: number = (CONE.top * height) / 2;
  const rise: number = (height - plate) / 3;
  for (let k: number = 0; k < 3; k++) {
    const share: number = (k + 0.5) / 3;
    builder.rod(
      `cone-${k + 1}`,
      foot + (top - foot) * share,
      AutoMovieEngineVector3.create(0, plate + k * rise, 0),
      AutoMovieEngineVector3.create(0, plate + (k + 1) * rise, 0),
      { color: k === 1 ? "#f2f2f2" : "#ff6a13" },
    );
  }
  builder.affordance({
    id: "top",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
  });
  return { success: true, value: builder.build(d.mass!) };
}

/**
 * The shape of CONE.
 */
interface ICone {
  /**
   * The `base` entry.
   */
  base: number;

  /**
   * The `foot` entry.
   */
  foot: number;

  /**
   * The `top` entry.
   */
  top: number;
}

/**
 * The Brimar 28 in cone's proportions to its height: its square base, its
 * cone's foot and its top (13.4, 9.8 and 2.1 in of 28).
 */
const CONE: Readonly<ICone> = {
  base: 13.4 / 28,
  foot: 9.8 / 28,
  top: 2.1 / 28,
};

/**
 * The estimated share of the cone height used by its base plate.
 */
const PLATE_RATIO: number = 0.04;
