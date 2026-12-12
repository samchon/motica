import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeIcePatch } from "../../sport/AutoMovieArchetypeIcePatch";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a finite freshwater-ice slab under its authored level surface. */
export function createIcePatchArchetype(
  params: AutoMovieArchetypeIcePatch.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<"surface", AutoMovieArchetypeIcePatch.Dimension> {
  const width = params.width ?? 2.4;
  const length = params.length ?? 4;
  const thickness = params.thickness ?? 0.025;
  const errors: IAutoMovieArchetypeError[] = [];
  for (const [axis, value] of [["width", width], ["length", length], ["thickness", thickness]] as const) {
    if (Number.isFinite(value) && value > 0) continue;
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "icePatch",
      axis,
      value,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m" },
      reason: `The ice patch ${axis} must be finite and positive.`,
      fix: `Give ${axis} in metres, greater than zero.`,
    }));
  }
  if (errors.length > 0) return refusedArchetypeConstruction(errors);

  const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeIcePatch.Dimension>(
    "icePatch",
    { width: "m", length: "m", thickness: "m", mass: "kg" },
    seed,
    params,
  );
  const footprint = "Stock ice staging footprint or authored footprint";
  draw.dimensions({
    width: AutoMovieArchetypeBand.metres(width, width, footprint),
    length: AutoMovieArchetypeBand.metres(length, length, footprint),
    thickness: AutoMovieArchetypeBand.metres(thickness, thickness, footprint),
  });
  // USACE EM 1110-2-1612, §2-2: freshwater ice at 0 °C.
  const mass = draw.derive("mass", width * length * thickness * 916.8);
  const builder = new AutoMovieArchetypeBuilder<"surface", AutoMovieArchetypeIcePatch.Dimension>({
    id: params.id,
    name: "level ice patch",
    material: "ice",
    draw,
  });
  builder.box(
    "ice",
    AutoMovieEngineVector3.create(width, thickness, length),
    AutoMovieEngineVector3.create(0, -thickness / 2, 0),
    { color: "#b6d7eb", surface: "ice" },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    materialPart: "ice",
    frame: AutoMovieArchetypeFrame.upright(AutoMovieEngineVector3.create(0, 0, 0)),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(mass) };
}
