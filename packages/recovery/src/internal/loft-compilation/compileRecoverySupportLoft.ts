import { AutoMovieEngineConvexSupportLoft } from "@automovie/engine";
import type {
  IAutoMovieConvexSupportLoft,
  IAutoMoviePhysicalYInterval,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoverySupportLoft,
  IAutoMovieRecoverySupportLoftBudget,
  IAutoMovieRecoverySupportRealization,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import { recoveryGeometryFinding } from "../operation-results/recoveryGeometryFinding";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import { scaleRecoveryLoftIntervals } from "./scaleRecoveryLoftIntervals";

/**
 * Compiles saved support curves into a lateral mesh, normal fans and
 * construction curves in metres.
 */
export function compileRecoverySupportLoft(
  recipe: IAutoMovieRecoverySupportLoft,
  budget: IAutoMovieRecoverySupportLoftBudget,
): IAutoMovieRecoveryResult<IAutoMovieRecoverySupportRealization> {
  const operator: IAutoMovieRecoveryResult<unknown>["operator"] =
    "image-support-loft-v1";
  try {
    if (
      !recipe.objectId.trim() ||
      !recipe.frame.trim() ||
      !recipe.loft.spans.length ||
      ![
        recipe.dimensions.widthScale,
        recipe.dimensions.depthScale,
        recipe.dimensions.heightScale,
      ].every((scale: number): boolean => scale >= 0.25 && scale <= 4) ||
      budget.maxPlanes < 3 ||
      recipe.loft.planes.length > budget.maxPlanes
    )
      throw new Error(
        "invalid-support-recipe: named object and frame, support spans, independent scales and a plane budget required",
      );
    for (const plane of recipe.loft.planes)
      if (Math.abs(Math.hypot(...plane.normal) - 1) > 64 * Number.EPSILON)
        throw new Error(
          "invalid-support-recipe: original plane normals must already be unit vectors",
        );
    const intervals: IAutoMoviePhysicalYInterval[] = scaleRecoveryLoftIntervals(
      recipe.loft.spans,
      recipe.dimensions.heightScale,
    );
    const lengths: number[] = recipe.loft.planes.map(
      (plane: IAutoMovieConvexSupportLoft["planes"][number]): number =>
        Math.hypot(
          plane.normal[0] / recipe.dimensions.widthScale,
          plane.normal[1] / recipe.dimensions.depthScale,
        ),
    );
    const loft: IAutoMovieConvexSupportLoft = {
      planes: recipe.loft.planes.map(
        (
          plane: IAutoMovieConvexSupportLoft["planes"][number],
          i: number,
        ): IAutoMovieConvexSupportLoft["planes"][number] => ({
          id: plane.id,
          normal: [
            plane.normal[0] / recipe.dimensions.widthScale / lengths[i],
            plane.normal[1] / recipe.dimensions.depthScale / lengths[i],
          ],
        }),
      ),
      spans: recipe.loft.spans.map(
        (
          span: IAutoMovieConvexSupportLoft["spans"][number],
          index: number,
        ): IAutoMovieConvexSupportLoft["spans"][number] => ({
          interval: intervals[index]!,
          offsets: span.offsets.map(
            (q: number[], i: number): [number, number, number, number] => [
              q[0]! / lengths[i]!,
              q[1]! / lengths[i]!,
              q[2]! / lengths[i]!,
              q[3]! / lengths[i]!,
            ],
          ),
        }),
      ),
    };
    const realized: ReturnType<typeof AutoMovieEngineConvexSupportLoft.realize> =
      AutoMovieEngineConvexSupportLoft.realize({
        ...budget,
        loft,
        topologyDomain: `support-loft:${recipe.objectId}`,
      });
    const warnings: IAutoMovieRecoveryError[] = realized.warnings?.map(recoveryGeometryFinding) ?? [];
    if (!realized.success && realized.value === null)
      return interruptedRecovery(operator, { ...realized, value: null, errors: realized.errors.map(recoveryGeometryFinding), warnings });
    const generated: NonNullable<(typeof realized)["value"]> = realized.value!;
    const value: IAutoMovieRecoverySupportRealization = {
        model: {
          id: recipe.objectId,
          name: null,
          origin: "generated",
          skeleton: null,
          body: null,
          asset: null,
          materials: [],
          parts: [
            {
              id: "lateral-surface",
              name: null,
              material: null,
              attachedBone: null,
              transform: null,
              geometry: { type: "mesh", mesh: generated.mesh },
            },
          ],
        },
        construction: generated.construction,
        generation: {
          events: generated.events,
          intervals: generated.intervals,
          vertices: generated.mesh.positions.length / 3,
          maximumBoundaryDefectMeters: generated.maximumBoundaryDefectMeters,
          faceChordBoundMeters: generated.faceChordBoundMeters,
          eventQualification: generated.eventQualification,
        },
    };
    if (!realized.success)
      return interruptedRecovery(operator, { ...realized, value, errors: realized.errors.map(recoveryGeometryFinding), warnings });
    const completed: IAutoMovieRecoveryResult<IAutoMovieRecoverySupportRealization> = completeRecovery(
      operator, "partial", value,
      [
        "Finite-view convex support approximation; physical concavity, end caps and interior remain unobserved, and enclosure is not certified",
      ],
    );
    return { ...completed, warnings: [...(completed.warnings ?? []), ...warnings] };
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      "refused",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}
