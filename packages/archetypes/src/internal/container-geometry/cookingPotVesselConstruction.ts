import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import { VESSEL_GRIP } from "./VESSEL_GRIP";
import { VESSEL_HANDLE } from "./VESSEL_HANDLE";
import { VESSEL_WALL } from "./VESSEL_WALL";
import type { VesselConstructionCookingPotContact } from "./VesselConstructionCookingPotContact";
import type { VesselConstructionCookingPotKind } from "./VesselConstructionCookingPotKind";
import { drawVesselConstruction } from "./drawVesselConstruction";

/**
 * Build a cooking pot with its own grasp arrangement.
 */
export function cookingPotVesselConstruction(
  kind: VesselConstructionCookingPotKind,
  params: Omit<AutoMovieArchetypeVessel.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<VesselConstructionCookingPotContact, AutoMovieArchetypeVessel.Dimension> {
  const admitted = drawVesselConstruction<VesselConstructionCookingPotContact>(
    kind,
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const r: number = d.diameter / 2;
  if (kind === "saucepan") {
    builder.rod(
      "handle",
      VESSEL_GRIP / 2,
      AutoMovieEngineVector3.create(r, d.height - VESSEL_GRIP, 0),
      AutoMovieEngineVector3.create(
        r + VESSEL_HANDLE,
        d.height - VESSEL_GRIP,
        0,
      ),
      {
        color: "#2c2f33",
      },
    );
    builder.affordance({
      id: "handle",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          r + VESSEL_HANDLE / 2,
          d.height - VESSEL_GRIP,
          0,
        ),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: VESSEL_GRIP,
      length: VESSEL_HANDLE,
    });
  } else {
    for (const [id, sign] of [
      ["leftHandle", 1],
      ["rightHandle", -1],
    ] as const) {
      const x: number = sign * (r + 0.03);
      builder.rod(
        id,
        VESSEL_GRIP / 2,
        AutoMovieEngineVector3.create(x, d.height - VESSEL_GRIP, -0.05),
        AutoMovieEngineVector3.create(x, d.height - VESSEL_GRIP, 0.05),
        {
          color: "#2c2f33",
        },
      );
      builder.affordance({
        id,
        kind: "handle",
        symmetry: "none",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(x, d.height - VESSEL_GRIP, 0),
          AutoMovieEngineVector3.create(0, 1, 0),
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
        grip: "hook",
        aperture: VESSEL_GRIP,
        length: 0.1,
      });
    }
    for (const [id, side, end] of [
      ["leftHandleFront", 1, 1],
      ["leftHandleBack", 1, -1],
      ["rightHandleFront", -1, 1],
      ["rightHandleBack", -1, -1],
    ] as const) {
      const z: number = end * (0.05 - VESSEL_GRIP / 2);
      builder.rod(
        id,
        VESSEL_GRIP / 2,
        AutoMovieEngineVector3.create(
          side * (r - VESSEL_WALL / 2),
          d.height - VESSEL_GRIP,
          z,
        ),
        AutoMovieEngineVector3.create(
          side * (r + 0.03),
          d.height - VESSEL_GRIP,
          z,
        ),
        { color: "#2c2f33" },
      );
    }
  }
  return { success: true, value: builder.build(d.mass) };
}
