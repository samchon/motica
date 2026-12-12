import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFieldHockeyStick } from "../../sport/AutoMovieArchetypeFieldHockeyStick";
import { FIELD_HOCKEY_STICK_TOE } from "./FIELD_HOCKEY_STICK_TOE";
import { contactsStickBuild } from "./contactsStickBuild";
import { drawStickBuild } from "./drawStickBuild";

/** A field hockey stick with a flat head face and round shaft grip. */
export function createFieldHockeyStickArchetype(
  params: AutoMovieArchetypeFieldHockeyStick.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFieldHockeyStick.Affordance,
  AutoMovieArchetypeFieldHockeyStick.Dimension
> {
  const admitted = drawStickBuild<AutoMovieArchetypeFieldHockeyStick.Affordance>("fieldHockey", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const head: number = d.head!;
  const width: number = d.width!;

  const color: string = "#2b5797";
  const toeDepth: number = width / 2;
  builder.box(
    "head",
    AutoMovieEngineVector3.create(FIELD_HOCKEY_STICK_TOE, toeDepth, width),
    AutoMovieEngineVector3.create(FIELD_HOCKEY_STICK_TOE / 4, toeDepth / 2, 0),
    {
      color,
    },
  );
  builder.box(
    "toe",
    AutoMovieEngineVector3.create(toeDepth, head / 2, width),
    AutoMovieEngineVector3.create(
      (3 * FIELD_HOCKEY_STICK_TOE) / 4 - toeDepth / 2,
      head / 4,
      0,
    ),
    {
      color,
    },
  );
  builder.rod(
    "heel",
    width / 2,
    AutoMovieEngineVector3.create(0, toeDepth, 0),
    AutoMovieEngineVector3.create(0, head, 0),
    {
      color,
    },
  );
  builder.rod(
    "shaft",
    width / 2,
    AutoMovieEngineVector3.create(0, head, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color,
    },
  );
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    FIELD_HOCKEY_STICK_TOE / 4,
    toeDepth / 2,
    width / 2,
  );
  contactsStickBuild(
    builder,
    length,
    head,
    face,
    FIELD_HOCKEY_STICK_TOE,
    "round",
    width,
  );
  return { success: true, value: builder.build(d.mass!) };
}
