import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCricketBat } from "../../sport/AutoMovieArchetypeCricketBat";
import { CRICKET_BAT_HANDLE } from "./CRICKET_BAT_HANDLE";
import { contactsStickBuild } from "./contactsStickBuild";
import { drawStickBuild } from "./drawStickBuild";

/** A cricket bat with a flat blade and two-hand handle grip. */
export function createCricketBatArchetype(
  params: AutoMovieArchetypeCricketBat.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCricketBat.Affordance,
  AutoMovieArchetypeCricketBat.Dimension
> {
  const admitted = drawStickBuild<AutoMovieArchetypeCricketBat.Affordance>("cricketBat", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const head: number = d.head!;
  const width: number = d.width!;
  const depth: number = d.depth!;

  builder.box(
    "blade",
    AutoMovieEngineVector3.create(width, head, depth),
    AutoMovieEngineVector3.create(0, head / 2, 0),
    {
      color: "#e8d3a1",
    },
  );
  builder.rod(
    "handle",
    CRICKET_BAT_HANDLE / 2,
    AutoMovieEngineVector3.create(0, head, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: "#1d1d1d",
    },
  );
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    head / 2,
    depth / 2,
  );
  const faceWidth: number = width;
  contactsStickBuild(builder, length, head, face, faceWidth, "round");
  return { success: true, value: builder.build(d.mass!) };
}
