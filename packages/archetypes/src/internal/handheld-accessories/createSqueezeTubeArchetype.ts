import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeSqueezeTube } from "../../props/AutoMovieArchetypeSqueezeTube";
import { prepareGroomingPropDraw } from "./prepareGroomingPropDraw";
import type { AutoMovieArchetypeCareItem } from "../../props/AutoMovieArchetypeCareItem";

/** Build a squeeze tube laid along `+Z` with its base end at Z zero. */
export function createSqueezeTubeArchetype(
  params: Omit<AutoMovieArchetypeSqueezeTube.IParams, "model"> & Pick<AutoMovieArchetypeCareItem.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSqueezeTube.Affordance,
  AutoMovieArchetypeSqueezeTube.Dimension
> {
  const admitted = prepareGroomingPropDraw<AutoMovieArchetypeSqueezeTube.Affordance>(
    "tube",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const width: number = d.width!;

  // A tube: a body and a cap at its far end; the cap's 15 mm length is authored.
  const cap: number = 0.015;
  builder.rod(
    "body",
    width / 2,
    AutoMovieEngineVector3.create(0, width / 2, 0),
    AutoMovieEngineVector3.create(0, width / 2, length - cap),
    { color: "#e9e2d0" },
  );
  builder.rod(
    "cap",
    width * 0.3,
    AutoMovieEngineVector3.create(0, width / 2, length - cap),
    AutoMovieEngineVector3.create(0, width / 2, length),
    { color: "#b9b2a0" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, width / 2, (length - cap) / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: width,
    length: length - cap,
  });
  builder.affordance({
    id: "cap",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, width / 2, length - cap / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: width * 0.6,
    travel: 720,
    parts: ["cap"],
  });
  builder.affordance({
    id: "face",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, width / 2, length),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
