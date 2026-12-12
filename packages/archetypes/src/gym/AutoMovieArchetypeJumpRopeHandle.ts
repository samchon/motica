import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { JumpRopeHandleDimension } from "../internal/training-apparatus/JumpRopeHandleDimension";
import { createJumpRopeHandleArchetype } from "../internal/training-apparatus/createJumpRopeHandleArchetype";
import { AutoMovieArchetypeJumpRope } from "./AutoMovieArchetypeJumpRope";

/** Constructs the jump rope handle archetype from its recipe. */
export namespace AutoMovieArchetypeJumpRopeHandle {
  /**
   * Build one skipping-rope handle in its mounting frame.
   *
   * The grip is centred at the origin and the barrel runs along local Z. The
   * `cordSocket` lies at the positive Z tip with its frame's +Y pointing out of
   * the end. Pass `dimensions.handleLength` in metres to the rope-skip sampler
   * when posing two matching handles.
   *
   * @param params The measured handle family, optional grip diameter in metres,
   *   and the model's scene id.
   * @param seed Draws the handle family when omitted from params. Without a
   *   seed the default is SR-1.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      AutoMovieArchetypeJumpRope.IParams,
      "handle" | "id" | "gripDiameter"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<"grip" | "cordSocket", JumpRopeHandleDimension> {
    return createJumpRopeHandleArchetype(params, seed);
  }
}
