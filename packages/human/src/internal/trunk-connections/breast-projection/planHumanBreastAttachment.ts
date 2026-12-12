import {
  AutoMovieEngineNaturalSpline,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieGeometryError,
  IAutoMovieHumanBreastConnection,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSectionFrame,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSegmentFrameUnit } from "../../kinematics/segment-frame/humanSegmentFrameUnit";
import type { IHumanBreastAttachmentInput } from "./IHumanBreastAttachmentInput";
import { humanResultFailure } from "../../result/humanResultFailure";
import type { IHumanBreastProjectionParams } from "./IHumanBreastProjectionParams";
import { buildHumanBreastProjectionNet } from "./buildHumanBreastProjectionNet";
import { buildHumanBreastProjectionWindow } from "./buildHumanBreastProjectionWindow";
import { computeHumanBreastAttachmentShare } from "./computeHumanBreastAttachmentShare";
import { evaluateHumanBreastWallMask } from "./evaluateHumanBreastWallMask";
import { mirrorHumanBreastRelief } from "./mirrorHumanBreastRelief";
import { readHumanBreastChords } from "./readHumanBreastChords";

/**
 * Read baseline and deformed mammary port chords and distribute axial chord
 * changes across the breast mound and bilateral chest wall according to
 * injectable sharing and wall-fade parameters.
 *
 * Mathematical and anatomical basis (`Derived` axial projection & periodic
 * spline interpolation over `ESTIMATE` sharing thresholds and fade bounds;
 * superior chest-wall cup distribution references `Source`: MPFB2 target mixer):
 * - Projects current and baseline angular-correspondence port chords onto the
 *   mound axis, partitions load via `computeHumanBreastAttachmentShare`, and
 *   synthesizes C2 bilateral chest-wall relief nets modulated by
 *   `evaluateHumanBreastWallMask` and `buildHumanBreastProjectionWindow`.
 *
 * Provisional status: single-specimen calibrated sharing thresholds and fade
 * bounds (`ESTIMATE`) until multi-subject breast/chest imaging replaces them.
 *
 * @param original Baseline chest and mound attachment sources.
 * @param current Deformed chest and mound attachment sources.
 * @param underbustMm Measured underbust plane station on the trunk chart, mm.
 * @param params Injectable projection margin, grid spacing, and attachment sharing controls.
 * @returns Mound advance and bilateral reliefs, or the unchanged attachment
 *   with the source findings in baseline and current order.
 */
export function planHumanBreastAttachment(
  original: IHumanBreastAttachmentInput,
  current: IHumanBreastAttachmentInput,
  underbustMm: number,
  params: Pick<
    IHumanBreastProjectionParams,
    "margin" | "netStationMm" | "netPhaseRad" | "attachment"
  >,
): IAutoMovieResult<IAutoMovieHumanBreastConnection.IAttachmentPlan, IAutoMovieGeometryError> {
  const empty: IAutoMovieHumanBreastConnection.IAttachmentPlan = { advance: 0, wall: [] };
  if (params.attachment.sharedMarginGrowth < 0)
    return {
      ...humanResultFailure(
        "breast attachment sharedMarginGrowth must be non-negative",
        "$input.params.attachment.sharedMarginGrowth",
        params.attachment.sharedMarginGrowth,
        "non-negative margin growth",
        "construction",
      ),
      value: empty,
    };

  const count: number = current.loop.shape?.length ?? 0;
  if (count === 0 || original.loop.shape?.length !== count)
    return { success: true, value: empty };
  const baselineChords: ReturnType<typeof readHumanBreastChords> =
    readHumanBreastChords(original, count);
  const currentChords: ReturnType<typeof readHumanBreastChords> =
    readHumanBreastChords(current, count);
  const warnings: IAutoMovieGeometryError[] = [
    ...(baselineChords.warnings ?? []),
    ...(currentChords.warnings ?? []),
  ];
  if (!baselineChords.success || !currentChords.success)
    return {
      success: false,
      value: empty,
      warnings,
      errors: [
        ...(baselineChords.success ? [] : baselineChords.errors),
        ...(currentChords.success ? [] : currentChords.errors),
      ],
    };
  const prior: AutoMovieVector3Tuple[] = baselineChords.value;
  const next: AutoMovieVector3Tuple[] = currentChords.value;

  const frame: IAutoMovieLoftSectionFrame = current.breast.axis.at(
    current.breast.stations[0]!,
  );
  const axis: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.cross(frame.v, frame.u),
  );
  const reach: number[] = next.map((chord: AutoMovieVector3Tuple): number =>
    AutoMovieEngineSolidVector.dot(chord, axis),
  );
  const delta: number[] = next.map(
    (chord: AutoMovieVector3Tuple, k: number): number =>
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(chord, prior[k]!),
        axis,
      ),
  );
  const baseline: number = Math.max(
    ...prior.map((chord: AutoMovieVector3Tuple): number =>
      Math.hypot(chord[0], chord[1], chord[2]),
    ),
  );
  const span: number =
    current.breast.stations.at(-1)! - current.breast.stations[0]! - current.rail;

  const partition: ReturnType<typeof computeHumanBreastAttachmentShare> =
    computeHumanBreastAttachmentShare(
      reach,
      delta,
      baseline,
      Math.max(0, span),
      params.attachment,
    );
  const share: number = partition.share;
  const advance: number = partition.advance;
  const residual: number[] = partition.residual;
  if (residual.every((value: number): boolean => value === 0))
    return { success: true, value: { advance, wall: [] }, warnings };

  const loop: IAutoMovieConstructionPortLoop = current.loop;
  const height: (phase: number) => number =
    AutoMovieEngineNaturalSpline.periodic(residual);
  const margin: number =
    params.margin + params.attachment.sharedMarginGrowth * share;
  const fade: (s: number, t: number) => number =
    buildHumanBreastProjectionWindow(loop, margin);
  const s0: number = loop.centre.station * 1000;
  const ds: number = loop.semi.stationMetres * 1000;
  const dt: number = loop.sense * loop.semi.phaseRadians;

  const relief: IAutoMovieLoftRelief = buildHumanBreastProjectionNet(
    "trunk.mammary.wall",
    loop,
    (s: number, t: number): number => {
      const x: number = (s - s0) / ds;
      const y: number = (t - loop.centre.phase) / dt;
      const radius: number = Math.hypot(x, y);
      const phase: number = Math.atan2(y, x);
      const shift: number = height(phase);
      return (
        fade(s, t) *
        evaluateHumanBreastWallMask(
          radius,
          phase,
          s,
          underbustMm,
          shift,
          share,
          params.attachment,
        )
      );
    },
    params,
    margin,
    share === 0 ? -Infinity : underbustMm,
  );
  relief.axis = axis;
  return {
    success: true,
    value: {
      advance,
      wall: [relief, mirrorHumanBreastRelief(relief, relief.name + ".twin")],
    },
    warnings,
  };
}
