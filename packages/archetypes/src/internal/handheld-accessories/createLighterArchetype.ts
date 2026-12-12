import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeLighter } from "../../props/AutoMovieArchetypeLighter";
import { prepareSmokingPropDraw } from "./prepareSmokingPropDraw";

/** Digital pocket lighter with a grip, wheel, button and effect locator. */
export function createLighterArchetype(
  params: AutoMovieArchetypeLighter.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLighter.Affordance,
  AutoMovieArchetypeLighter.Dimension
> {
  const admitted = prepareSmokingPropDraw<AutoMovieArchetypeLighter.Affordance>(
    "lighter",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const width: number = d.width!;
  const height: number = d.length!;
  const depth: number = d.diameter!;
  const wheel: number = depth * 0.3;
  builder.box(
    "body",
    AutoMovieEngineVector3.create(width, height - 2 * wheel, depth),
    AutoMovieEngineVector3.create(0, (height - 2 * wheel) / 2, 0),
    { color: "#c0392b" },
  );
  builder.rod(
    "wheel",
    wheel,
    AutoMovieEngineVector3.create(-width * 0.2, height - wheel, depth * 0.1),
    AutoMovieEngineVector3.create(width * 0.2, height - wheel, depth * 0.1),
    { color: "#8a8d91" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, (height - 2 * wheel) / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: depth,
    length: height - 2 * wheel,
  });
  builder.affordance({
    id: "wheel",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height - wheel, depth * 0.1),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    travel: 90,
    parts: ["wheel"],
  });
  builder.affordance({
    id: "valve",
    kind: "button",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height - 2 * wheel, -depth * 0.25),
    ),
    extent: null,
    travel: 0.003,
  });
  builder.affordance({
    id: "flame",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height + 0.015, depth * 0.3),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
