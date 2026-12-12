import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStagePoleBladeProp } from "../../props/AutoMovieArchetypeStagePoleBladeProp";
import type { IStagePoleBladePropBlade } from "./IStagePoleBladePropBlade";
import { STAGE_POLE_BLADE_PROP_BLADES } from "./STAGE_POLE_BLADE_PROP_BLADES";
import { STAGE_POLE_BLADE_PROP_SIDE_BLADE } from "./STAGE_POLE_BLADE_PROP_SIDE_BLADE";
import type { StagePoleBladePropSection } from "./StagePoleBladePropSection";
import { addEdgeStagePoleBladeProp } from "./addEdgeStagePoleBladeProp";
import { addOutlineStagePoleBladeProp } from "./addOutlineStagePoleBladeProp";
import { addRearStagePoleBladeProp } from "./addRearStagePoleBladeProp";
import { buildStageShaftConstruction } from "./buildStageShaftConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { STAGE_POLE_BLADE_PROP_KINDS } from "./STAGE_POLE_BLADE_PROP_KINDS";

/** Padded pole-blade silhouette. */
export function createStagePoleBladePropArchetype(
  params: AutoMovieArchetypeStagePoleBladeProp.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStagePoleBladeProp.Affordance,
  AutoMovieArchetypeStagePoleBladeProp.Dimension
> {
  const kind: AutoMovieArchetypeStagePoleBladeProp.Kind = params.kind;
  if (!STAGE_POLE_BLADE_PROP_KINDS.includes(kind))
    return refuseArchetypeVariant("stagePoleBladeProp", "kind", kind, STAGE_POLE_BLADE_PROP_KINDS);
  const blade: IStagePoleBladePropBlade = STAGE_POLE_BLADE_PROP_BLADES[kind];
  return buildStageShaftConstruction(
    kind,
    params,
    seed,
    blade.sections[0]![0],
    (builder, height, shaftTop, shaftRadius) => {
      addOutlineStagePoleBladeProp(builder, "blade", blade.sections, height);
      const tip: StagePoleBladePropSection = blade.sections[blade.sections.length - 1]!;
      builder.affordance({
        id: "tip",
        kind: "surface",
        direction: "along",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(
            ((tip[1] + tip[2]) / 2) * height,
            height,
            0,
          ),
        ),
        extent: null,
      });
      addEdgeStagePoleBladeProp(
        builder,
        "edge",
        blade.sections[blade.edge]!,
        blade.sections[blade.edge + 1]!,
        height,
      );
      addRearStagePoleBladeProp(
        builder,
        blade.sections[blade.edge]!,
        blade.sections[blade.edge + 1]!,
        height,
      );
      if (kind === "sideBlade") {
        addOutlineStagePoleBladeProp(builder, "sideBlade", STAGE_POLE_BLADE_PROP_SIDE_BLADE, height);
        addEdgeStagePoleBladeProp(builder, "side-edge", STAGE_POLE_BLADE_PROP_SIDE_BLADE[0], STAGE_POLE_BLADE_PROP_SIDE_BLADE[1], height);
      }
      builder.affordance({
        id: "shaft",
        kind: "bar",
        symmetry: "round",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(0, shaftTop / 2, 0),
          AutoMovieEngineVector3.create(0, 0, -1),
          AutoMovieEngineVector3.create(0, 1, 0),
        ),
        extent: null,
        grip: "two-hand",
        aperture: 2 * shaftRadius,
        length: shaftTop,
      });
      for (const [id, fraction] of [
        ["grip-lower", 0.3],
        ["grip-upper", 0.7],
      ] as const)
        builder.affordance({
          id,
          kind: "handle",
          symmetry: "round",
          frame: AutoMovieArchetypeFrame.facing(
            AutoMovieEngineVector3.create(0, shaftTop * fraction, 0),
            AutoMovieEngineVector3.create(0, 0, -1),
            AutoMovieEngineVector3.create(0, 1, 0),
          ),
          extent: null,
          grip: "power",
          aperture: 2 * shaftRadius,
          length: Math.min(0.14, 0.18 * shaftTop),
        });
    },
  );
}
