import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeHighJump } from "../../sport/AutoMovieArchetypeHighJump";
import { highJumpBox } from "./highJumpBox";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A vertical jump's apparatus: the high jump's two uprights and crossbar, or
 * the pole vault's standards, crossbar and planting box.
 */
export function createHighJumpArchetype(
  params: AutoMovieArchetypeHighJump.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHighJump.Affordance,
  AutoMovieArchetypeHighJump.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHighJump.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHighJump.Dimension>(
      "highJump",
      AutoMovieArchetypeHighJump.UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeHighJump.Kind = params.kind ?? "highJump";
  if (!Object.hasOwn(AutoMovieArchetypeHighJump.BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, AutoMovieArchetypeHighJump.BANDS);
  const d: Partial<Record<AutoMovieArchetypeHighJump.Dimension, number>> =
    draw.dimensions(
      AutoMovieArchetypeHighJump.BANDS[kind],
      AutoMovieArchetypeHighJump.BANDS,
    );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHighJump.Affordance,
    AutoMovieArchetypeHighJump.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: kind === "highJump" ? "high jump" : "pole vault",
    draw,
  });
  const radius: number = d.diameter! / 2;
  const centre: number = d.height! - radius;
  const length: number = d.length!;
  const at: number = kind === "highJump" ? 0 : d.setback!;

  // The high jump's uprights carry the bar's ends; a pole vault's standards stand clear of its ends and reach in with arms to the pegs.
  const standing: number =
    kind === "highJump"
      ? d.span! / 2
      : length / 2 + AutoMovieArchetypeHighJump.UPRIGHT;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    builder.rod(
      `upright-${side}`,
      AutoMovieArchetypeHighJump.UPRIGHT / 2,
      AutoMovieEngineVector3.create(sign * standing, 0, at),
      AutoMovieEngineVector3.create(
        sign * standing,
        d.height! + AutoMovieArchetypeHighJump.ABOVE,
        at,
      ),
      { color: "#d8d2c4", density: 2 },
    );
    if (kind === "poleVault")
      builder.rod(
        `arm-${side}`,
        AutoMovieArchetypeHighJump.UPRIGHT / 4,
        AutoMovieEngineVector3.create(
          sign * standing,
          d.height! - d.diameter! - AutoMovieArchetypeHighJump.UPRIGHT / 4,
          at,
        ),
        AutoMovieEngineVector3.create(
          (sign * d.span!) / 2,
          d.height! - d.diameter! - AutoMovieArchetypeHighJump.UPRIGHT / 4,
          at,
        ),
        { color: "#d8d2c4" },
      );
  }
  builder.rod(
    "crossbar",
    radius,
    AutoMovieEngineVector3.create(-length / 2, centre, at),
    AutoMovieEngineVector3.create(length / 2, centre, at),
    { color: "#e8c547", density: 0.3 },
  );
  builder.affordance({
    id: "bar",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, centre, at),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    aperture: d.diameter!,
    length,
  });
  if (kind === "poleVault") highJumpBox(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
