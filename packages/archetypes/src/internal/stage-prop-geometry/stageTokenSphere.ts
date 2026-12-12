import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import type { StageTokenConstructionBuild } from "./StageTokenConstructionBuild";
import type { StageTokenSphereKind } from "./StageTokenSphereKind";
import { projectileFlight } from "./projectileFlight";

/**
 * Record the round screen-prop body.
 *
 * The selected prop's sphere, model-space grip and recorded resting material
 * share one radius.
 *
 * @param builder The selected prop builder.
 * @param d Resolved display dimensions in metres and kilograms.
 * @param kind One of the round digital silhouettes.
 * @param model The selected reference model if any.
 * @returns The digital model and its authored contact frames.
 * @throws {IAutoMovieArchetypeError} For inputs the selected catalogue profile
 *   cannot use.
 */
export function stageTokenSphere(
  builder: Parameters<StageTokenConstructionBuild>[0],
  d: Parameters<StageTokenConstructionBuild>[1],
  kind: StageTokenSphereKind,
  model: AutoMovieArchetypeProjectile.Model | undefined,
): ReturnType<StageTokenConstructionBuild> {
  const r: number = d.diameter! / 2;
  const stone: boolean = kind === "stone";
  builder.ball(kind, r, AutoMovieEngineVector3.create(0, r, 0), {
    color: stone ? "#8a8580" : "#6f6f72",
    ...(kind === "ball"
      ? {}
      : { surface: stone ? ("stone" as const) : ("steel" as const) }),
  });
  builder.affordance({
    id: "body",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip:
      kind === "ball"
        ? "precision"
        : kind === "grenade" || stone
          ? "power"
          : "two-hand",
    aperture: d.diameter!,
  });

  return builder.build(d.mass!, {
    ...(kind === "ball"
      ? {}
      : { rests: stone ? ("stone" as const) : ("steel" as const) }),
    ...projectileFlight(kind, model, r),
  });
}
