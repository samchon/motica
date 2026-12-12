import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanVariationProfile,
  IAutoMovieMotionHumanVariationProfiled,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { WALK_STEPS_WIDTH } from "../locomotion/WALK_STEPS_WIDTH";
import { walkWalking } from "../locomotion/walkWalking";
import type { IHumanVariationProfileRow } from "./IHumanVariationProfileRow";
import { humanVariationProfileRow } from "./humanVariationProfileRow";

/** Select a measured cohort and bind its comfortable gait to a canonical rig. */
export function prepareHumanVariationProfile(
  body: IAutoMovieMotionHumanBody,
  props: IAutoMovieMotionHumanVariationProfile,
): IAutoMovieResult<IAutoMovieMotionHumanVariationProfiled, IAutoMovieMotionError, null> {
  const selected: ReturnType<typeof humanVariationProfileRow> = humanVariationProfileRow(props);
  if (!selected.success) return selected;
  const row: IHumanVariationProfileRow = selected.value;
  const m: IAutoMovieBodyMeasure = body.measure;
  // Separate population means can round or average to different speeds. Keep
  // the measured step and cadence coupled on the planner's one speed clock.
  const speed: number = (row.step * row.cadence) / 60;
  const froude: number =
    speed ** 2 / (AutoMovieEngineGravity.STANDARD * m.hipHeight);
  const walk: IAutoMovieMotionHumanWalkGait = walkWalking(froude);
  const stepScale: number = row.step / (m.hipHeight * walk.step(froude));
  const width: number = row.width ?? m.hipHeight * WALK_STEPS_WIDTH;
  const gait: IAutoMovieMotionHumanWalkGait = {
    ...walk,
    step: (fr: number): number => stepScale * walk.step(fr),
    swing: row.swing === undefined ? walk.swing : 2 * row.swing,
    width: width / m.hipHeight,
    ...(props.kind === "prosthetic" && row.asymmetry !== undefined
      ? { limp: { side: props.side ?? "right", share: row.asymmetry } }
      : {}),
  };
  const source: IAutoMovieMotionHumanVariation.IUse["source"] = {
    type: "cited",
    citation: row.citation,
  };
  const uses: IAutoMovieMotionHumanVariation.IUse[] = [
    { key: "variation.profile.step", value: row.step, source },
    { key: "variation.profile.cadence", value: row.cadence, source },
  ];
  if (row.width !== undefined)
    uses.push({ key: "variation.profile.width", value: row.width, source });
  if (row.swing !== undefined)
    uses.push({ key: "variation.profile.swing", value: row.swing, source });
  if (row.asymmetry !== undefined)
    uses.push({ key: "variation.profile.asymmetry", value: row.asymmetry, source });
  const { crown, chin } = body.surfaces.regions;
  const head: IAutoMovieResolvedBone = preparePoseBones(body, ["head"])({
    skeleton: body.skeleton.id,
    root: null,
    joints: [],
  })[AutoMovieEngineBoneIndex.head]!;
  const value: IAutoMovieMotionHumanVariationProfiled = {
    gait,
    stoop: gait.lean,
    width,
    speed,
    proportions: {
      head:
        AutoMovieEngineQuaternion.rotateVector(
          head.worldRotation,
          AutoMovieEngineVector3.subtract(crown.point, chin.point),
        ).y / m.stature,
      shoulders: (2 * m.shoulderHalfWidth) / m.stature,
      arm: (m.upperArm + m.forearm + m.hand) / m.stature,
      trunk: (m.shoulderHeight - m.hipHeight) / m.stature,
      leg: m.hipHeight / m.stature,
    },
    uses,
  };
  return { success: true, value };
}
