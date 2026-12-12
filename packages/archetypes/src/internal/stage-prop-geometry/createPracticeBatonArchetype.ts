import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypePracticeBaton } from "../../weapons/AutoMovieArchetypePracticeBaton";
import { contactsClubBuild } from "./contactsClubBuild";
import { drawClubBuild } from "./drawClubBuild";
import type { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";

/** An inert straight practice baton for film staging. */
export function createPracticeBatonArchetype(
  params: Omit<AutoMovieArchetypePracticeBaton.IParams, "model"> & Pick<AutoMovieArchetypeClub.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePracticeBaton.Affordance,
  AutoMovieArchetypePracticeBaton.Dimension
> {
  const admitted = drawClubBuild<AutoMovieArchetypePracticeBaton.Affordance>(
    "baton",
    params,
    seed,
    "baton",
    "plastic",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const thick: number = d.diameter! / 2;

  builder.rod(
    "shaft",
    thick,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    { color: "#2c2f33" },
  );
  contactsClubBuild(builder.affordance.bind(builder), length, thick, thick, 0.08, 0.12, "power");
  return { success: true, value: builder.build(d.mass!) };
}
