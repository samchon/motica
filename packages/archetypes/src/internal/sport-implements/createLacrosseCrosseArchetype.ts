import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeLacrosseCrosse } from "../../sport/AutoMovieArchetypeLacrosseCrosse";
import { contactsStickBuild } from "./contactsStickBuild";
import { drawStickBuild } from "./drawStickBuild";

/** A lacrosse crosse with a mesh pocket, scoop and shaft grip. */
export function createLacrosseCrosseArchetype(
  params: AutoMovieArchetypeLacrosseCrosse.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLacrosseCrosse.Affordance,
  AutoMovieArchetypeLacrosseCrosse.Dimension
> {
  const admitted = drawStickBuild<AutoMovieArchetypeLacrosseCrosse.Affordance>("lacrosse", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const head: number = d.head!;
  const width: number = d.width!;
  const depth: number = d.depth!;

  const section: number = 0.007;
  const pocketDepth: number = 0.045;
  const net: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    head / 2,
    -pocketDepth,
  );
  function rim(step: number): IAutoMovieVector3 {
    const angle: number = (2 * Math.PI * step) / 12;
    return AutoMovieEngineVector3.create(
      (width / 2 + section) * Math.sin(angle),
      section + ((head - section) * (1 + Math.cos(angle))) / 2,
      0,
    );
  }
  builder.rod(
    "shaft",
    depth / 2,
    AutoMovieEngineVector3.create(0, head, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: "#28323d",
    },
  );
  for (let step: number = 0; step < 12; ++step) {
    builder.rod(`rim-${step}`, section, rim(step), rim(step + 1), {
      color: "#d2d2cb",
      round: true,
    });
    if (step % 2 === 0)
    builder.rod(`mesh-${step}`, 0.0015, rim(step), net, {
      color: "#aeb2b0",
    });
  }
// A nominal Sixes ball has about a 32 mm radius and an origin at
// its bottom. Its centre sits inside the pocket behind the face.
  builder.affordance({
    id: "pocket",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, head / 2 - 0.032, -0.018),
    ),
    extent: null,
  });
  builder.affordance({
    id: "scoop",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, section, section),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: section * 2,
  });
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, head / 2, 0);
  const faceWidth: number = width;
  contactsStickBuild(builder, length, head, face, faceWidth, "round", depth);
  return { success: true, value: builder.build(d.mass!) };
}
