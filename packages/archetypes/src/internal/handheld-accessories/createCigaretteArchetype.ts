import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeCigarette } from "../../props/AutoMovieArchetypeCigarette";
import type { ISmokingPropDrawParams } from "./ISmokingPropDrawParams";
import { prepareSmokingPropDraw } from "./prepareSmokingPropDraw";

/** Inert cigarette proxy with a pinch, filter contact and lit-end locator. */
export function createCigaretteArchetype(
  params: Pick<
    ISmokingPropDrawParams,
    "id" | "length" | "diameter" | "filter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCigarette.Affordance,
  AutoMovieArchetypeCigarette.Dimension
> {
  const admitted = prepareSmokingPropDraw<AutoMovieArchetypeCigarette.Affordance>(
    "cigarette",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const radius: number = d.diameter! / 2;
  const filter: number = d.filter!;
  const length: number = d.length!;
  builder.rod(
    "filter",
    radius,
    AutoMovieEngineVector3.create(0, radius, 0),
    AutoMovieEngineVector3.create(0, radius, filter),
    { color: "#c98f4e" },
  );
  builder.rod(
    "paper",
    radius,
    AutoMovieEngineVector3.create(0, radius, filter),
    AutoMovieEngineVector3.create(0, radius, length),
    { color: "#f1efe8" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, radius, filter + 0.01),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: 2 * radius,
  });
  builder.affordance({
    id: "mouth",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, radius, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
    ),
    extent: null,
  });
  builder.affordance({
    id: "flame",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, radius, length),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
