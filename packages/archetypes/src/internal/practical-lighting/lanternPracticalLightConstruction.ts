import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { LIGHT_GLOBE_TOP } from "./LIGHT_GLOBE_TOP";
import { LIGHT_LANTERN_ESTIMATES } from "./LIGHT_LANTERN_ESTIMATES";
import type { PracticalLightConstructionLanternContact } from "./PracticalLightConstructionLanternContact";
import { drawPracticalLightConstruction } from "./drawPracticalLightConstruction";

/**
 * Build a raised-bail lantern with a standing base, grip and hanging hook.
 */
export function lanternPracticalLightConstruction(
  params: Omit<AutoMovieArchetypeLight.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<PracticalLightConstructionLanternContact, AutoMovieArchetypeLight.Dimension> {
  const admitted = drawPracticalLightConstruction<PracticalLightConstructionLanternContact>(
    "lantern",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  // The fount up to the burner, the globe over it, the cap to the body's top, and the bail raised over all along X.
  const foot: number = LIGHT_LANTERN_ESTIMATES.fount;
  const crown: number = foot + d.height!;
  const half: number = d.base! / 2;
  const wire: number = LIGHT_LANTERN_ESTIMATES.wire;
  // The bail's wire runs on this line, its top at the read raised height.
  const hang: number = d.bail! - wire / 2;
  const color: string = "#9c2a22";
  builder.rod(
    "fount",
    half,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, foot, 0),
    { color },
  );
  // Blended glass: the flame inside draws first at render order -1 and the
  // globe's tint blends over it; the globe casts no shadow, so the light
  // inside it lights the room.
  builder.rod(
    "globe",
    d.shade! / 2,
    AutoMovieEngineVector3.create(0, foot, 0),
    AutoMovieEngineVector3.create(0, crown, 0),
    {
      color: "#e8eef0",
      opacity: LIGHT_LANTERN_ESTIMATES.globe,
    },
  );
  builder.rod(
    "cap",
    LIGHT_GLOBE_TOP / 2,
    AutoMovieEngineVector3.create(0, crown, 0),
    AutoMovieEngineVector3.create(0, d.overall!, 0),
    { color },
  );
  for (const [part, sign] of [
    ["bailLeft", 1],
    ["bailRight", -1],
  ] as const)
    builder.rod(
      part,
      wire / 2,
      AutoMovieEngineVector3.create(sign * half, foot, 0),
      AutoMovieEngineVector3.create(sign * half, hang, 0),
      { color: "#4a4d50" },
    );
  builder.rod(
    "bail",
    wire / 2,
    AutoMovieEngineVector3.create(-half, hang, 0),
    AutoMovieEngineVector3.create(half, hang, 0),
    {
      color: "#4a4d50",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, hang, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: wire,
    length: d.base!,
  });
  builder.affordance({
    id: "hook",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, hang, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "light",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, foot, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
