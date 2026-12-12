import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeIceHockeyStick } from "../../sport/AutoMovieArchetypeIceHockeyStick";
import { ICE_HOCKEY_STICK_BLADE } from "./ICE_HOCKEY_STICK_BLADE";
import { contactsStickBuild } from "./contactsStickBuild";
import { drawStickBuild } from "./drawStickBuild";

/** An ice hockey stick with a blade face and a two-hand shaft grip. */
export function createIceHockeyStickArchetype(
  params: AutoMovieArchetypeIceHockeyStick.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeIceHockeyStick.Affordance,
  AutoMovieArchetypeIceHockeyStick.Dimension
> {
  const admitted = drawStickBuild<AutoMovieArchetypeIceHockeyStick.Affordance>("iceHockey", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const head: number = d.head!;
  const width: number = d.width!;
  const depth: number = d.depth!;

  builder.box(
    "blade",
    AutoMovieEngineVector3.create(d.reach!, head, ICE_HOCKEY_STICK_BLADE),
    AutoMovieEngineVector3.create(d.reach! / 2, head / 2, 0),
    {
      color: "#1d1d1d",
    },
  );
  builder.box(
    "shaft",
    AutoMovieEngineVector3.create(width, length - head, depth),
    AutoMovieEngineVector3.create(0, (length + head) / 2, 0),
    {
      color: "#d8d8d8",
    },
  );
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    d.reach! / 2,
    head / 2,
    ICE_HOCKEY_STICK_BLADE / 2,
  );
  const faceWidth: number = d.reach!;
  contactsStickBuild(builder, length, head, face, faceWidth, "half", depth);
  return { success: true, value: builder.build(d.mass!) };
}
