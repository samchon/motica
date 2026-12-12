import type {
  IAutoMovieFrameEdgeError,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { IRow } from "./IRow";

/**
 * Report a cut by the frame's sides as a warning and return its coverage row.
 *
 * A cut confirmed on an opaque drawn surface is `confirmed`; one seen only on a
 * transparent surface, or inferred from bounds the surface could not check, is
 * a `candidate`. A budget stop leaves the row `deferred` and an unreadable
 * surface leaves it `unsupported`, each with its candidate.
 */
export function reportFrameEdge(
  findings: IAutoMovieInspectionDiagnostics.IFinding[],
  row: IRow,
  result: IAutoMovieResult<AutoMovieRenderInspectionCamera.IFrameEdgeInside | AutoMovieRenderInspectionCamera.IFrameEdgeCrossed, IAutoMovieFrameEdgeError, null>,
): IAutoMovieInspectionDiagnostics.ICoverage {
  if (!result.success)
    return {
      ...row,
      success: false,
      type: "unsupported",
      reason: result.errors[0]!.reason,
    };
  const measured = result.value!;
  if (
    measured.type === "inside" ||
    (measured.surface.success && measured.surface.value?.type === "clear")
  )
    return { ...row, success: true };
  const { crossings, surface } = measured;
  const cut = surface.success && surface.value?.type === "cut" ? surface.value : undefined;
  const extents: number[] = crossings.flatMap(
    (crossing: AutoMovieRenderInspectionCamera.IFrameEdgeCrossing): number[] =>
      crossing.extent === undefined ? [] : [crossing.extent],
  );
  const sides: string = crossings
    .map(
      (crossing: AutoMovieRenderInspectionCamera.IFrameEdgeCrossing): string =>
        crossing.side,
    )
    .join(" ");
  const confirmed: boolean =
    cut?.opaque ?? false;
  findings.push({
    check: row.check,
    key: row.key,
    code: "frame-edge-cut",
    paths: [row.key],
    category: "warning",
    confidence: confirmed ? "confirmed" : "candidate",
    message: `Required subject ${row.key} ${confirmed ? "is" : "may be"} cut by the ${sides.replaceAll(" ", " and ")} ${crossings.length > 1 ? "edges" : "edge"} of the delivery frame.`,
    witness: {
      rank: Math.max(...extents),
      measurements: [
        { name: "crossed-sides", value: sides, unit: "sides" },
        ...crossings.flatMap(
          (
            crossing: AutoMovieRenderInspectionCamera.IFrameEdgeCrossing,
          ): IAutoMovieInspectionDiagnostics.IMeasurement[] =>
            crossing.extent === undefined
              ? []
              : [
                  {
                    name: `${crossing.side}-edge-extent`,
                    value: crossing.extent,
                    unit: "normalized device units",
                  },
                ],
        ),
        ...(cut !== undefined
          ? [
              {
                name: "frame-edge-triangles",
                value: cut.triangles,
                unit: "triangles",
              },
              ...(cut.fraction === undefined
                ? []
                : [
                    {
                      name: "visible-fraction-by-projected-surface-area",
                    value: cut.fraction,
                      unit: "fraction",
                    },
                  ]),
            ]
          : []),
      ],
    },
  });
  return surface.success
    ? { ...row, success: true }
    : {
        ...row,
        success: false,
        type: surface.errors[0]!.cause === "over-budget" ? "deferred" : "unsupported",
        reason: surface.errors[0]!.reason,
      };
}
