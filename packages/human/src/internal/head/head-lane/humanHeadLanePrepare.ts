import type {
  AutoMovieHumanSex,
  IAutoMovieGeometryError,
  IAutoMovieHumanEyeSeat,
  IAutoMovieHumanHeadComposer,
  IAutoMovieHumanHeadInputs,
  IAutoMovieHumanHeadLane,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadPlacement,
  IAutoMovieHumanHeadPrior,
  IAutoMovieHumanNeckSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadAnchorsOf } from "../head-anchors/humanHeadAnchorsOf";
import { humanHeadComposerPrepare } from "../head-composer/humanHeadComposerPrepare";
import { humanHeadMedianProfileProfileAt } from "../head-median-profile/humanHeadMedianProfileProfileAt";
import { humanHeadNeckScalarsAxis } from "../head-neck-scalars/humanHeadNeckScalarsAxis";
import { humanHeadOriginalSourcesCreate } from "../head-original-sources/humanHeadOriginalSourcesCreate";
import { humanHeadPoseCreate } from "../head-pose/humanHeadPoseCreate";
import { HUMAN_HEAD_PRIOR_PRIOR } from "../head-prior/HUMAN_HEAD_PRIOR_PRIOR";
import { HUMAN_HEAD_LANE_SEARCH } from "./HUMAN_HEAD_LANE_SEARCH";

/**
 * Prepare the exact material source and body/appearance records first.
 *
 * @evidence contracts/common.md#principled-implementation The public layout and selected tragion, ear-top and face-fullness laws prepare the canonical mass; the same closed plan supplies all records.
 * @evidence contracts/common.md#clear-and-simple-design Independent body observations need no regional face source or complete head tree.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No regional failure is hidden or replaced, and source preparation claims no completed merge or head skin.
 * @evidence contracts/common.md#meaningful-documentation Inputs are the immutable invocation reused by create; calibration-mm sources remain distinct from metre operators.
 * @evidence contracts/performance.md#efficient-algorithms One layout and mass preparation plus constant-size records; no regional part or final body realization occurs.
 * @evidence contracts/performance.md#reuse-equivalent-work A later create borrows these exact sources and records without rebuilding mass or neck.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns the source, records and fixed-size placement context; no global cache is added.
 */
export function humanHeadLanePrepare(
  inputs: IAutoMovieHumanHeadInputs,
  sex: AutoMovieHumanSex,
  neck: IAutoMovieHumanNeckSource.IOutput,
  shared?: IAutoMovieHumanHeadPlacement.IOutput,
): IAutoMovieResult<IAutoMovieHumanHeadLane.IPrepared, IAutoMovieGeometryError, null> {
  const placed: ReturnType<typeof humanHeadPoseCreate> = shared === undefined
    ? humanHeadPoseCreate(inputs, sex, neck)
    : { success: true, value: shared };
  if (!placed.success) return placed;
  const pose = placed.value;
  const layout: IAutoMovieHumanHeadLayout = pose.neck.layout;
  const places: IAutoMovieHumanHeadComposer.IPlaces = pose.places;
  const tragion: number = places.tragion!;
  const composed = humanHeadComposerPrepare(
      layout,
      inputs.head.earPair,
      neck.bottom[1],
      places,
    );
  if (!composed.success) return composed;
  const source = composed.value;
  const originals: IAutoMovieHumanHeadLane.IPrepared["originals"] =
    humanHeadOriginalSourcesCreate(source, inputs.head.earPair, places).request;
  const plan: IAutoMovieHumanHeadLayout = source.layout;
  const face: IAutoMovieHumanHeadPrior.IFace =
    HUMAN_HEAD_PRIOR_PRIOR.face;
  const seat: number =
    humanHeadMedianProfileProfileAt(plan, plan.nasion) -
    face.eyeRecess * plan.scale;
  const eyes: IAutoMovieHumanEyeSeat[] = (["left", "right"] as const).map(
    (side: "left" | "right"): IAutoMovieHumanEyeSeat => ({
      side,
      centre: [
        seat - face.marginForward * plan.scale,
        plan.eye + face.globeRise * plan.scale,
        (side === "left" ? 1 : -1) * plan[side].place,
      ],
      radius: face.radius * plan.scale,
    }),
  );
  const value: IAutoMovieHumanHeadLane.IPrepared = {
    source,
    places,
    originals,
    face: "head.mass",
    search: { phase: 0, from: 0, to: HUMAN_HEAD_LANE_SEARCH },
    radius: plan.neck.radius,
    cap: plan.neck.radius / 2,
    eyes,
    landmarks: humanHeadAnchorsOf(plan, eyes),
    stature: plan.vertex,
    skeleton: {
      neckBase: humanHeadNeckScalarsAxis(source.layout.neck).point(
        neck.bottom[1],
      ),
      occiput: source.guides.axis.at(tragion).origin,
      crown: source.guides.axis.at(plan.vertex).origin,
      neckRadius: plan.neck.radius,
    },
  };
  return { success: true, value };
}
