import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import type { PracticalLightConstructionWickContact } from "./PracticalLightConstructionWickContact";
import type { PracticalLightConstructionWickKind } from "./PracticalLightConstructionWickKind";
import { drawPracticalLightConstruction } from "./drawPracticalLightConstruction";

/**
 * Build a candle or a fictional torch body with a light frame at the wick or
 * animated tip.
 */
export function wickPracticalLightConstruction(
  kind: PracticalLightConstructionWickKind,
  params: Omit<AutoMovieArchetypeLight.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<PracticalLightConstructionWickContact, AutoMovieArchetypeLight.Dimension> {
  const admitted = drawPracticalLightConstruction<PracticalLightConstructionWickContact>(
    kind,
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  // A candle's taper, or a torch's shaft with its wick head at the top: the grip runs below the head.
  const length: number = d.length!;
  const radius: number = d.diameter! / 2;
  const head: number = kind === "fireTorch" ? d.headDiameter! : 0;
  builder.rod(
    "shaft",
    radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: kind === "candle" ? "#f4efe1" : "#6b4a2b",
    },
  );
  if (kind === "fireTorch")
    builder.rod(
      "head",
      head / 2,
      AutoMovieEngineVector3.create(0, length - head, 0),
      AutoMovieEngineVector3.create(0, length, 0),
      {
        color: "#3a3330",
      },
    );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: kind === "candle" ? "precision" : "power",
    aperture: 2 * radius,
    length: length - head,
  });
  builder.affordance({
    id: "light",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
