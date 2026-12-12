import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";

/**
 * Bind a model-space construction point to the part already built.
 *
 * @param archetype Producer identity used by a missing-part refusal.
 * @param parts Current builder parts, with unit-scale rigid transforms.
 * @param id The real part carrying the anchor.
 * @param point Construction point in model metres.
 * @returns A part-local span endpoint, or a finding for the carrier and point.
 */
export function archetypeSpanAnchor(
  archetype: string,
  parts: readonly IAutoMovieModelPart[],
  id: string,
  point: IAutoMovieVector3,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IPartEnd> {
  const part: IAutoMovieModelPart | undefined = parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
  );
  if (part === undefined)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "span.anchor",
      value: id,
      feasible: {
        kind: "alternatives",
        values: parts.map(
          (candidate: IAutoMovieModelPart): string => candidate.id,
        ),
      },
      reason: "the span's rigid carrier has not been built",
      fix: "name an existing carrier or build it before declaring the attachment",
    });
  const frame: IAutoMovieModelPart["transform"] =
    part.transform ?? AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 });
  const norm: number = Math.hypot(
    frame.rotation.x,
    frame.rotation.y,
    frame.rotation.z,
    frame.rotation.w,
  );
  if (
    ![frame.scale.x, frame.scale.y, frame.scale.z].every(
      (scale: number): boolean => scale === 1,
    ) ||
    !Number.isFinite(norm) ||
    Math.abs(norm - 1) > 64 * Number.EPSILON ||
    ![point.x, point.y, point.z].every(Number.isFinite)
  )
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "span.anchor",
      value: id,
      feasible: null,
      reason:
        "a span anchor requires an existing rigid part and a model-space point",
      fix: "build the actual carrier first and supply its model-space attachment point",
    });
  const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(frame.rotation),
    AutoMovieEngineVector3.subtract(point, frame.translation),
  );
  return { success: true, value: { type: "part", part: id, at: local } };
}
