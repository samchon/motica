import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeJumpRope } from "../../gym/AutoMovieArchetypeJumpRope";
import type { IJumpRopeHandle } from "./IJumpRopeHandle";
import { JUMP_ROPE_BANDS } from "./JUMP_ROPE_BANDS";
import { JUMP_ROPE_HANDLES } from "./JUMP_ROPE_HANDLES";
import { JUMP_ROPE_UNITS } from "./JUMP_ROPE_UNITS";
import type { JumpRopeHandleDimension } from "./JumpRopeHandleDimension";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build one skipping-rope handle in its mounting frame. */
export function createJumpRopeHandleArchetype(
  params: Pick<
    AutoMovieArchetypeJumpRope.IParams,
    "handle" | "id" | "gripDiameter"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<"grip" | "cordSocket", JumpRopeHandleDimension> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<JumpRopeHandleDimension> =
    new AutoMovieArchetypeDrawSession<JumpRopeHandleDimension>(
      "jumpRopeHandle",
      JUMP_ROPE_UNITS,
      seed,
      params,
      errors,
    );
  const handle: IJumpRopeHandle = draw.model(
    "handle",
    params.handle,
    JUMP_ROPE_HANDLES,
  );
  const length: number = handle.figures.handleLength;
  const { gripDiameter } = draw.dimensions({
    gripDiameter: JUMP_ROPE_BANDS.gripDiameter,
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);

  // Allocate the provisional whole-rope midpoint equally to its two handles.
  const { minimum, maximum } = JUMP_ROPE_BANDS.mass;
  const mass: number = draw.derive("mass", (minimum + maximum) / 4);
  const builder: AutoMovieArchetypeBuilder<"grip" | "cordSocket", JumpRopeHandleDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "plastic",
      id: params.id,
      name: `skipping rope handle ${handle.name}`,
      draw,
    });
  const tip: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, 0, length / 2);
  builder.rod(
    "barrel",
    gripDiameter / 2,
    AutoMovieEngineVector3.create(0, 0, -length / 2),
    tip,
    {
      color: "#2c2f33",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: gripDiameter,
    length,
  });
  builder.affordance({
    id: "cordSocket",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      tip,
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(mass) };
}
