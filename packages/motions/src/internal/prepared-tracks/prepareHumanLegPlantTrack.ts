import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { refineHumanLimbSocketContact } from "../limb-chain-placement/refineHumanLimbSocketContact";
import { prepareHumanAdaptiveKnotsResult } from "../posture-curves/prepareHumanAdaptiveKnots";
import type { IPreparedLimbGoal } from "../prepared-track-sampling/IPreparedLimbGoal";
import { humanOutgoingTrackSecond } from "../prepared-track-sampling/humanOutgoingTrackSecond";
import { prepareClosePreparedLimb } from "../prepared-track-sampling/prepareClosePreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { prepareReadPreparedLimb } from "../prepared-track-sampling/prepareReadPreparedLimb";
import { prepareReadPreparedLimbFrame } from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";

/** Re-aim a native leg at its actual sole pivot, then bake the ankle curve. */
export function prepareHumanLegPlantTrack(
  body: IAutoMovieMotionHumanBody,
  track: IAutoMovieMotionHumanPreparedLimb,
  read: (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>,
  anchor: IAutoMovieVector3,
  socket: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  if (track.end === track.start) return { success: true, value: track };
  const place = preparePlacePreparedBone(
    body,
    body.chains[track.limb]!.parent!,
  );
  const close = prepareClosePreparedLimb(body, track.limb);
  const displayed = prepareReadPreparedLimb(body, track.limb);
  const requested = prepareReadPreparedLimbFrame(track);
  const swivel = prepareReadPreparedScalar(track.swivel);
  const twist = prepareReadPreparedScalar(track.twist);
  const fitted: ReturnType<typeof prepareHumanAdaptiveKnotsResult> = prepareHumanAdaptiveKnotsResult({
    start: track.start,
    end: track.end,
    requiredTimes: track.position.times,
    finest: HUMAN_ARM_TRAJECTORY_STEP,
    tolerance: {
      kind: "absolute",
      absolute: AutoMovieEngineFilmTolerance.REFINEMENT,
    },
    evaluate: (time: number): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> => {
      const observed: ReturnType<typeof read> = read(humanOutgoingTrackSecond(time, track.end));
      if (!observed.success) return observed;
      const posture: IAutoMovieMotionHumanPosture = observed.value;
      const parent = place(posture);
      const offset = socket(posture);
      const asked: IPreparedLimbGoal = {
        ...requested(time),
        swivel: swivel(time),
        twist: twist(time),
      };
      const fit = (position: IAutoMovieVector3) =>
        displayed(parent, close(parent, { ...asked, position }));
      const { target } = refineHumanLimbSocketContact(
        anchor,
        offset,
        asked.position,
        fit(asked.position),
        fit,
        (shown) => shown,
      );
      return { ...observed, value: [target.x, target.y, target.z] };
    },
  });
  // The displayed curve reads local seconds instead of normalised time.
  if (!fitted.success) return fitted;
  const knots: typeof fitted.value = fitted.value;
  type Segment = NonNullable<typeof knots.trajectory.quintics>[number];
  const coefficients: number[] = knots.trajectory.quintics!.flatMap(
    ({ end, coefficients }: Segment): number[] =>
      coefficients.flatMap((axis: readonly number[]): number[] =>
        axis.map((value: number, power: number): number => value / end ** power),
      ),
  );
  return { ...fitted, value: {
    ...track,
    position: { times: knots.times, width: 3, degree: 5, coefficients },
  } };
}
