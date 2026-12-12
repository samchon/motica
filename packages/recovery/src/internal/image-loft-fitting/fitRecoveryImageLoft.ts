import type {
  IAutoMovieEllipticLoft,
  IAutoMovieRecoveryImageDirectionSolverCreation,
  IAutoMovieRecoveryImageFit,
  IAutoMovieRecoveryImageFitPolicy,
  IAutoMovieRecoveryImageObservation,
  IAutoMovieRecoveryImageProfileSample,
  IAutoMovieRecoveryImageProfilesFitting,
  IAutoMovieRecoveryImageSource,
  IAutoMovieRecoveryImageSupportsPreparation,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import {
  createRecoveryImageDirectionSolver,
} from "../camera-calibration/createRecoveryImageDirectionSolver";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import {
  prepareRecoveryImageSupports,
} from "../image-observations/prepareRecoveryImageSupports";
import { fitRecoveryImageProfiles } from "../profile-fitting/fitRecoveryImageProfiles";

/**
 * Infer aligned elliptical sections from calibrated horizontal silhouette
 * supports. At each common physical Y, midpoint = cos(a) centreX + sin(a)
 * centreZ and halfWidth squared = cos(a) squared radiusX squared + sin(a)
 * squared radiusZ squared. These are support-function constraints; matching the
 * left or right contour across views as a material point would be incorrect.
 * Three distinct squared support directions permit an overdetermined family
 * check. Passed checks remain conditional on the stated ellipse prior and
 * supplied rigid camera calibration. Different row charts use piecewise linear
 * interpolation only within their common measured interval. No endpoint
 * extrapolation, inferred cap or unseen concavity is generated. Increasing
 * uniform cubic spline spaces are tried in order until every compared support
 * meets the pixel budget or maxSpans is exhausted.
 */
export function fitRecoveryImageLoft(
  observation: IAutoMovieRecoveryImageObservation,
  policy: IAutoMovieRecoveryImageFitPolicy,
  options: IAutoMovieRecoveryOptions = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoveryImageFit> {
  const operator: IAutoMovieRecoveryResult<unknown>["operator"] =
    "image-elliptic-loft-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  let callback: boolean = false;
  try {
    if (pollRecoveryCancellation(cancellation))
      return terminateRecovery(operator, "cancelled", ["Cancelled before image fitting"]);

    if (
      !observation ||
      observation.method !== "fixed-background-channel-distance-v1" ||
      !observation.objectId.trim() ||
      !observation.frame.trim() ||
      policy.maxViews < 1 ||
      policy.maxRows < 1 ||
      policy.maxSpans < 1 ||
      policy.maximumResidualPx <= 0 ||
      policy.minimumDirectionRatio <= 0 ||
      policy.minimumDirectionRatio >= 1 ||
      policy.minimumSplineRatio <= 0 ||
      policy.minimumSplineRatio >= 1 ||
      observation.views.length < 3 ||
      observation.views.length > policy.maxViews
    )
      throw new Error(
        "invalid-image-fit: a named frame, three to maxViews observations, residual/rank thresholds and positive budgets required",
      );
    const prepared: ReturnType<typeof prepareRecoveryImageSupports> = prepareRecoveryImageSupports(observation, policy);
    if (!prepared.success) return { ...prepared, operator, type: "refused" };
    const {
      lower,
      upper,
      directions,
      stations,
      supports,
    }: IAutoMovieRecoveryImageSupportsPreparation.IResult =
      prepared.value;
    const unique: number[] = [];
    for (const direction of directions) {
      const squared: number = direction.c * direction.c;
      if (
        !unique.some(
          (value: number): boolean =>
            Math.abs(value - squared) <= policy.minimumDirectionRatio,
        )
      )
        unique.push(squared);
    }
    if (unique.length < 3)
      throw new Error(
        "insufficient-directions: three separated squared-support directions are needed to test the family",
      );
    const radiiSolver: IAutoMovieRecoveryImageDirectionSolverCreation.IResult =
      createRecoveryImageDirectionSolver(
        directions.map(
          (direction: (typeof directions)[number]): [number, number] => [
            direction.c ** 2,
            direction.s ** 2,
          ],
        ),
        policy.minimumDirectionRatio,
      );
    const centreSolver: IAutoMovieRecoveryImageDirectionSolverCreation.IResult =
      createRecoveryImageDirectionSolver(
        directions.map(
          (direction: (typeof directions)[number]): [number, number] => [
            direction.c,
            direction.s,
          ],
        ),
        policy.minimumDirectionRatio,
      );
    let familyResidual: number = 0;
    const samples: IAutoMovieRecoveryImageProfileSample<
      [number, number, number, number]
    >[] = stations.map(
      (
        yMm: number,
        row: number,
      ): IAutoMovieRecoveryImageProfileSample<
        [number, number, number, number]
      > => {
        const squaredWidths: number[] = [],
          midpoints: number[] = [];
        for (let view: number = 0; view < directions.length; view++) {
          const measured: (typeof supports)[number][number] =
            supports[view][row];
          const half: number = (measured.upperMm - measured.lowerMm) / 2;
          const midpoint: number = measured.lowerMm / 2 + measured.upperMm / 2;
          squaredWidths.push(half ** 2);
          midpoints.push(midpoint);
        }
        const [rx2, rz2]: [number, number] = radiiSolver.solve(squaredWidths);
        const [centreX, centreZ]: [number, number] =
          centreSolver.solve(midpoints);
        if (rx2 <= 0 || rz2 <= 0)
          throw new Error(
            "inconsistent-support: section equations do not admit positive ellipse axes",
          );
        const values: [number, number, number, number] = [
          Math.sqrt(rx2),
          Math.sqrt(rz2),
          centreX,
          centreZ,
        ];
        for (let view: number = 0; view < directions.length; view++) {
          const direction: (typeof directions)[number] = directions[view];
          const half: number = Math.hypot(
            direction.c * values[0],
            direction.s * values[1],
          );
          const midpoint: number =
            direction.c * centreX + direction.s * centreZ;
          familyResidual = Math.max(
            familyResidual,
            Math.abs(midpoint - half - supports[view][row].lowerMm) /
              observation.views[view].camera.pixelPitchMm,
            Math.abs(midpoint + half - supports[view][row].upperMm) /
              observation.views[view].camera.pixelPitchMm,
          );
        }
        if (familyResidual > policy.maximumResidualPx)
          throw new Error(
            `unsupported-family: section support residual at least ${familyResidual} px exceeds ${policy.maximumResidualPx} px`,
          );
        return { yMm, values };
      },
    );
    function evaluate(
      loft: IAutoMovieEllipticLoft,
      yMm: number,
    ): [number, number, number, number] {
      const y: number = yMm * 0.001;
      const span: IAutoMovieEllipticLoft["spans"][number] =
        loft.spans.find(
          (candidate: IAutoMovieEllipticLoft["spans"][number]): boolean =>
            y <= candidate.interval.upperY,
        ) ?? loft.spans[loft.spans.length - 1];
      const t: number =
        (y - span.interval.lowerY) /
        (span.interval.upperY - span.interval.lowerY);
      const weights: number[] = [
        (1 - t) ** 3,
        3 * t * (1 - t) ** 2,
        3 * t * t * (1 - t),
        t ** 3,
      ];
      function evaluate(
        field: "radiusX" | "radiusZ" | "centreX" | "centreZ",
      ): number {
        return (
          1000 *
          span[field].reduce(
            (sum: number, control: number, index: number): number =>
              sum + weights[index] * control,
            0,
          )
        );
      }
      return [
        evaluate("radiusX"),
        evaluate("radiusZ"),
        evaluate("centreX"),
        evaluate("centreZ"),
      ];
    }
    let last: string = "maximum span count exhausted";
    for (
      let spans: number = 1;
      spans <= policy.maxSpans && spans + 3 <= samples.length;
      spans++
    ) {
      if (pollRecoveryCancellation(cancellation))
        return terminateRecovery(
          operator,
          "cancelled",
          ["Cancelled between profile candidates"],
        );
      let candidate: IAutoMovieRecoveryImageProfilesFitting.IResult;
      try {
        candidate = fitRecoveryImageProfiles(
          samples,
          spans,
          policy.minimumSplineRatio,
        );
      } catch (failure: unknown) {
        if (
          !(failure instanceof Error) ||
          !failure.message.startsWith("unsupported-profile:")
        )
          throw failure;
        last = failure.message;
        continue;
      }
      let residual: number = 0;
      for (let row: number = 0; row < stations.length; row++) {
        const fitted: [number, number, number, number] = evaluate(
          candidate.loft,
          stations[row],
        );
        for (let view: number = 0; view < directions.length; view++) {
          const direction: (typeof directions)[number] = directions[view];
          const half: number = Math.hypot(
            direction.c * fitted[0],
            direction.s * fitted[1],
          );
          const midpoint: number =
            direction.c * fitted[2] + direction.s * fitted[3];
          residual = Math.max(
            residual,
            Math.abs(midpoint - half - supports[view][row].lowerMm) /
              observation.views[view].camera.pixelPitchMm,
            Math.abs(midpoint + half - supports[view][row].upperMm) /
              observation.views[view].camera.pixelPitchMm,
          );
        }
      }
      callback = true;
      options.onProgress?.("image-profile-candidate", spans, policy.maxSpans);
      callback = false;
      const cancelled: boolean = pollRecoveryCancellation(cancellation);
      if (residual > policy.maximumResidualPx) {
        if (cancelled)
          return terminateRecovery(operator, "cancelled", ["Cancelled before fit transfer"]);
        last = `support residual ${residual} px`;
        continue;
      }
      const diagnostics: string[] = [
        "Lateral surface is inferred under the aligned elliptical-section prior; silhouettes do not observe hidden concavities or interior structure",
        "Only the common row-centre interval is generated; end caps and noncommon image regions remain unobserved",
        "Supplied cameras and asserted rigidity are inputs, not estimated or independently verified results",
        "Different row charts use within-domain linear support interpolation; reported residuals are conditional on segmentation and calibration",
      ];
      return completeRecovery<IAutoMovieRecoveryImageFit>(
        operator,
        "partial",
        {
          recipe: {
            family: policy.family,
            objectId: observation.objectId,
            frame: observation.frame,
            loft: candidate.loft,
            dimensions: { widthScale: 1, depthScale: 1, heightScale: 1 },
            coverage: {
              lateralSurface: "inferred-under-aligned-ellipse-prior",
              endCaps: "unobserved",
              interior: "unobserved",
              cameras: "supplied",
            },
          },
          cohort: observation.cohort,
          sources: observation.views.map(
            (
              view: IAutoMovieRecoveryImageObservation["views"][number],
            ): IAutoMovieRecoveryImageSource => ({
              id: view.id,
              sha256: view.sourceSha256,
            }),
          ),
          maximumResidualPx: residual,
          familyResidualPx: familyResidual,
          directionRank: {
            radii: radiiSolver.ratio,
            centres: centreSolver.ratio,
          },
          splineRankRatio: candidate.rankRatio,
          counts: {
            rows: stations.length,
            spans,
            freeScalars: 4 * (spans + 3),
          },
          observedIntervalMm: [lower, upper],
          diagnostics,
        },
        diagnostics,
        cancelled ? [recoveryFinding(operator, "cancelled", "Cancelled before fit transfer")] : [],
      );
    }
    throw new Error(
      `fit-budget-exhausted: ${last}; no candidate met every support constraint`,
    );
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      cancellation.requested
        ? "cancelled"
        : cancellation.callback || callback
          ? "failed"
          : "refused",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}
