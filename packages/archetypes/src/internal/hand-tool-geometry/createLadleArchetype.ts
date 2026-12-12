import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeLadle } from "../../props/AutoMovieArchetypeLadle";
import type { IHandToolDrawParams } from "./IHandToolDrawParams";

import { handleHandToolDraw } from "./handleHandToolDraw";
import { prepareHandToolDraw } from "./prepareHandToolDraw";

/** Build a ladle with its handle from Y zero and its bowl toward `+Y`. */
export function createLadleArchetype(
  params: Pick<
    IHandToolDrawParams,
    "id" | "length" | "gripDiameter" | "mass" | "bowl"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLadle.Affordance,
  AutoMovieArchetypeLadle.Dimension
> {
  const admitted = prepareHandToolDraw<"ladle", AutoMovieArchetypeLadle.Affordance>(
    "ladle",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length;
  const radius: number = d.gripDiameter / 2;

  const handle: number = length - d.bowl;
  handleHandToolDraw(builder, handle, radius, {
    steel: true,
    precision: true,
  });

  // A ladle's bowl beyond its handle, its opening toward +Z.
  builder.ball(
    "bowl",
    d.bowl / 2,
    AutoMovieEngineVector3.create(0, length - d.bowl / 2, 0),
    {
      color: "#b9bcc0",
      surface: "steel",
    },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length - d.bowl / 2, d.bowl / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
