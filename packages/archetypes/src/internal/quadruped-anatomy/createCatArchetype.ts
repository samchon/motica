import { AutoMovieArchetypeCat } from "../../animals/AutoMovieArchetypeCat";
import { type AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateCohortQuadrupedAffordance } from "../quadruped-placement/CreateCohortQuadrupedAffordance";
import { createCohortQuadruped } from "../quadruped-placement/createCohortQuadruped";
import { CAT_BODY_REFERENCE } from "./CAT_BODY_REFERENCE";
import { buildCatBody } from "./buildCatBody";

/** Build one bare adult domestic-cat prototype for ordinary walking shots. */
export function createCatArchetype(
  params: AutoMovieArchetypeCat.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  CreateCohortQuadrupedAffordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  return createCohortQuadruped({
    kind: "cat",
    name: (): string => "adult domestic cat prototype",
    names: ["adult"],
    choices: ["adult"],
    reference: "adult",
    references: { adult: CAT_BODY_REFERENCE },
    body: buildCatBody,
    params: { id: params.id, mass: params.mass, tempo: params.tempo },
    seed,
  });
}
