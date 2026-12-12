import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { equineBreathingDisplay } from "../quadruped-anatomy/equineBreathingDisplay";
import type { IQuadrupedFootingFramedPlane } from "./IQuadrupedFootingFramedPlane";
import type { IQuadrupedFootingSource } from "./IQuadrupedFootingSource";
import type { QuadrupedRestFloorPartFloor } from "./QuadrupedRestFloorPartFloor";
import { displayQuadrupedFootingPart } from "./displayQuadrupedFootingPart";
import { frameQuadrupedFootingPlane } from "./frameQuadrupedFootingPlane";
import { preparePoseQuadrupedRestFloor } from "./preparePoseQuadrupedRestFloor";
import { prepareQuadrupedFootingOverlap } from "./prepareQuadrupedFootingOverlap";

/**
 * The least vertical lift that keeps every solid of a displayed model out of
 * every authored footing plane it overlaps, zero when none enters one.
 *
 * A contact correction applied after an inertialized cut (Holden, Dead
 * Blending, 2023; the engine's `inertializePose` places contact corrections
 * after the blend): the decaying offsets start with a finite acceleration, so a
 * hoof released from a planted stance can dip micrometres into its bed before
 * the target carries it clear. Lifting the whole displayed body by the depth
 * keeps the bed a support, never a solid passed through, and the lift is zero
 * once nothing enters.
 *
 * Each part's horizontal extent and its lowest surface along each overlapping
 * plane's normal are read from its solid (`QuadrupedRestFloor`), as
 * `AutoMovieArchetypeQuadrupedFooting.prepare`'s verification reads them; a
 * separation `d` below a plane of upward normal `n` needs a vertical lift of `d
 * / n_y`.
 * @param scene The authored footing.
 * @param source The rigid source model for the cut.
 * @returns A reader of the displayed solids and placement, giving a vertical
 * lift in metres, at least zero.
 */
export function prepareQuadrupedFootingClearance(
  scene: AutoMovieArchetypeQuadrupedFooting.IScene,
  source: IQuadrupedFootingSource,
): (model: Pick<IQuadrupedFootingSource, "parts" | "convexCells">, placement: IAutoMovieTransform) => number {
  const planes: readonly IQuadrupedFootingFramedPlane[] = scene.planes.map(
    (plane: AutoMovieArchetypeQuadrupedFooting.IPlane): IQuadrupedFootingFramedPlane => ({
      plane,
      ...frameQuadrupedFootingPlane(plane),
    }),
  );
  const display: ReturnType<typeof equineBreathingDisplay> = equineBreathingDisplay(source);
  const floors: readonly QuadrupedRestFloorPartFloor[] = preparePoseQuadrupedRestFloor(
    source, source.parts, display,
  );
  return (model: Pick<IQuadrupedFootingSource, "parts" | "convexCells">, placement: IAutoMovieTransform): number => {
    let lift: number = 0;
    for (const [index, part] of model.parts.entries()) {
      if (part.transform === null)
        throw new RangeError(
          `Footing clearance needs a posed solid ${part.id}`,
        );
      if (
        displayQuadrupedFootingPart(part, model.convexCells, display?.ribcage) ||
        (part.geometry.type === "primitive" && part.geometry.shape.type === "plane")
      )
        continue;
      const floor: QuadrupedRestFloorPartFloor = floors[index]!;
      const world: IAutoMovieTransform =
        AutoMovieArchetypeFrame.compose(placement, part.transform);
      const overlaps = prepareQuadrupedFootingOverlap(
        (transform: IAutoMovieTransform): number => floor(part, transform),
        world,
      );
      for (const { plane, frame, normal } of planes) {
        if (!overlaps(plane)) continue;
        const separation: number = floor(
          part,
          AutoMovieArchetypeFrame.compose(frame, world),
        );
        if (separation < 0) lift = Math.max(lift, -separation / normal.y);
      }
    }
    return lift;
  };
}
