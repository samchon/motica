import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanHeadFrontSource,
  IAutoMovieHumanHeadLayout,
  IAutoMovieViewAxis,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadMedianProfileProfileAt } from "../head-median-profile/humanHeadMedianProfileProfileAt";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Compose the retained lower source, one regular bridge and the upper head.
 * The upper scalar is the original root-parameter spline of its anatomical
 * values, not an asserted exact replay of the analytic median between knots.
 *
 * @param plan Shared layout in calibration mm.
 * @param axis Actual original level-plane origin and basis.
 * @param sites Complete increasing mass stations with their original ids.
 * @param radius Already prepared actual neck source; absent only on a layout without neck curves.
 * @returns One source with complete normalized parameter jets at every knot.
 *
 * @evidence contracts/common.md#principled-implementation Reads actual endpoint jets from the two owning scalar fields, joins them in the identical root clock and scales jets by the complete output span and its square.
 * @evidence contracts/common.md#clear-and-simple-design The returned declaration is the sole front scalar for original viewing, native sections and lofting.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No population C point, physical-pole derivative, surrogate curve or independent natural derivative is inserted into the composed field.
 * @evidence contracts/common.md#meaningful-documentation Names the legacy constant prototype separately from the required current neck source and states the between-knot authority.
 * @evidence contracts/performance.md#efficient-algorithms Each source is prepared once; station reads use the engine's indexed quintic or natural reader.
 * @evidence contracts/performance.md#reuse-equivalent-work The caller's radius and axis are borrowed unchanged and all final knots reuse those prepared fields.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns copied scalar records; temporary readers and spline preparations end with this call.
 */
export function humanHeadFrontSourceOf(
  plan: IAutoMovieHumanHeadLayout,
  axis: IAutoMovieViewAxis.IAxis,
  sites: readonly IAutoMovieHumanHeadFrontSource.Site[],
  radius: IAutoMovieViewOutline.IOutline | null,
): IAutoMovieViewPart.IOutline {
  const neck: typeof plan.neck.curves = plan.neck.curves;
  if (neck !== undefined && radius === null)
    throw new Error(
      "The head front requires its actual prepared neck radius",
    );
  const first: number = sites[0]!.station;
  const lower: number = neck?.band[1] ?? plan.y0;
  if (first >= lower || lower >= plan.menton || plan.menton >= plan.vertex)
    throw new Error(
      "The head front needs an increasing neck-band to menton to crown source interval",
    );
  if (
    !sites.some(
      (site: IAutoMovieHumanHeadFrontSource.Site): boolean =>
        site.station === lower,
    ) ||
    !sites.some(
      (site: IAutoMovieHumanHeadFrontSource.Site): boolean =>
        site.station === plan.menton,
    )
  )
    throw new Error(
      "The head front requires both original handover stations in its emitted partition",
    );
  const parameter: NonNullable<IAutoMovieViewPart.IOutline["parameter"]> = {
    type: "root",
    end: "top",
    pole: plan.vertex,
  };
  const scale: number =
    neck === undefined ? 1 : neck.extents.front / neck.lateral;

  // A missing current source was refused above. The retired layout's
  // declared constant prototype is a different, explicit input case.
  const bottom: IAutoMovieViewOutline.IOutline =
    radius ??
    prepare({
      parameter,
      knots: [first, lower].map(
        (station: number): IAutoMovieViewPart.IKnot => ({
          site: "neck.prototype",
          station,
          value: plan.neck.radius,
          jet: { first: 0, second: 0 },
        }),
      ),
    });
  const upper: IAutoMovieViewOutline.IOutline = prepare({
    parameter,
    knots: sites
      .filter(
        (site: IAutoMovieHumanHeadFrontSource.Site): boolean =>
          site.station >= plan.menton,
      )
      .map(
        (
          site: IAutoMovieHumanHeadFrontSource.Site,
        ): IAutoMovieViewPart.IKnot => ({
          site: site.site,
          station: site.station,
          value:
            site.station === plan.vertex
              ? 0
              : humanHeadMedianProfileProfileAt(
                  plan,
                  site.station,
                ) - axis.at(site.station).origin[0],
        }),
      ),
  });
  const a: IAutoMovieViewOutline.IReading = read(bottom, lower);
  const b: IAutoMovieViewOutline.IReading = read(upper, plan.menton);
  const bridgeSpan: number =
    Math.sqrt(plan.vertex - lower) - Math.sqrt(plan.vertex - plan.menton);
  const bridge: IAutoMovieViewOutline.IOutline = prepare({
    parameter,
    knots: [
      {
        site: "neck.cylinder.upper",
        station: lower,
        value: a.value * scale,
        jet: {
          first: a.parameterJet[0] * scale * bridgeSpan,
          second: a.parameterJet[1] * scale * bridgeSpan * bridgeSpan,
        },
      },
      {
        site: "menton",
        station: plan.menton,
        value: b.value,
        jet: {
          first: b.parameterJet[0] * bridgeSpan,
          second: b.parameterJet[1] * bridgeSpan * bridgeSpan,
        },
      },
    ],
  });
  const span: number = Math.sqrt(plan.vertex - first);

  // All incident pieces share each endpoint's actual two jets. Copying
  // every retained jet prevents a global natural refit at the handover.
  return {
    parameter,
    knots: sites.map(
      (
        site: IAutoMovieHumanHeadFrontSource.Site,
      ): IAutoMovieViewPart.IKnot => {
        const source: IAutoMovieViewOutline.IOutline =
          site.station <= lower
            ? bottom
            : site.station < plan.menton
              ? bridge
              : upper;
        const factor: number = site.station <= lower ? scale : 1;
        const value: IAutoMovieViewOutline.IReading = read(
          source,
          site.station,
        );
        return {
          site: site.site,
          station: site.station,
          value: value.value * factor,
          jet: {
            first: value.parameterJet[0] * factor * span,
            second: value.parameterJet[1] * factor * span * span,
          },
        };
      },
    ),
  };
}

/**
 * Prepare the declared scalar without replacing a failed source.
 */
function prepare(
  outline: IAutoMovieViewPart.IOutline,
): IAutoMovieViewOutline.IOutline {
  const sourceResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(outline);
  if (!sourceResult.success)
    throw new Error(`Head front source: ${humanResultReason(sourceResult)}`);
  return sourceResult.value;
}

/**
 * Keep parameter jets even where a physical station jet is singular.
 */
function read(
  source: IAutoMovieViewOutline.IOutline,
  station: number,
): IAutoMovieViewOutline.IReading {
  const valueResult = AutoMovieEngineViewOutlineRead.at(source, station);
  if (!valueResult.success)
    throw new Error(`Head front source: ${humanResultReason(valueResult)}`);
  return valueResult.value;
}
