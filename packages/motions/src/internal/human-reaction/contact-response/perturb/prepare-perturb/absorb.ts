import {
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLean,
  IAutoMovieMotionHumanPerturb,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolveBalanceOutcome,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { noHumanMotionValue } from "../../../../human-refusal-diagnostics/noHumanMotionValue";
import {
  composeMotionHumanAction,
} from "../../../../phase-clock/composeMotionHumanAction";
import { motionClock } from "../../../../phase-clock/motionClock";
import {
  prepareHumanFrameLocal,
} from "../../../../reference-frames/prepareHumanFrameLocal";
import { humanBaseStill } from "../../../../stance-preparation/humanBaseStill";
import {
  prepareStrikingLegGoals,
} from "../../../../striking-legs/prepareStrikingLegGoals";
import {
  readStrikingEntryFeet,
} from "../../../../striking-target/readStrikingEntryFeet";
import { humanTrunkPoseSway } from "../../../../trunk-pose/humanTrunkPoseSway";
import type { AbsorbPlantPart } from "./AbsorbPlantPart";
import { SETTLED } from "./SETTLED";
import { prepareShift } from "./prepareShift";

/**
 * The absorb: the hips carried along the push and back over the feet by the
 * critically damped pendulum at the body's frequency, the feet planted.
 * Parameter context: The action's context.
 * Parameter outcome: The engine's outcome, for the centre's velocity after the
 * impulse.
 * Parameter push: The push's horizontal direction, world.
 * Returns: The plan.
 */
export function absorb(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPerturb.IParams>,
  outcome: IAutoMovieResolveBalanceOutcome.IOutcome,
  push: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const w0: number =
    AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFrequency(
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum(
        body.measure.hipHeight,
      ),
    );
  const speed: number = AutoMovieEngineVector3.dot(outcome.velocity, push);

  // Settled to within e^-4 (under 2 %) of the peak: x(t) / x(1 / ω0) =
  // τ e^(1 - τ) at τ = ω0 t, which falls to e^-4 where τ - ln τ = 5.
  const duration: number = SETTLED / w0;
  const clock: IAutoMovieMotionClock = motionClock(duration, [
    { name: "peak", time: 1 / w0 },
  ]);
  const local: IAutoMovieVector3 = prepareHumanFrameLocal({
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.yaw,
  })(push);
  const feet: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = readStrikingEntryFeet(context.entry);
  const legsAt: ReturnType<typeof prepareStrikingLegGoals> =
    prepareStrikingLegGoals(body, feet);
  const composed = composeMotionHumanAction({
    base: humanBaseStill(duration, {
      root: entry.root,
      yaw: entry.yaw,
      pitch: entry.pitch,
      roll: entry.roll,
      joints: entry.joints,
      limbs: {},
    }),
    clock,
    primitives: [
      humanTrunkPoseSway({
        body,
        start: 0,
        end: duration,
        angles: (): IAutoMovieMotionHumanLean.IAngles => ({
          pitch: 0,
          roll: 0,
        }),
        shift: prepareShift(local, speed, w0),
        legs: legsAt,
      }),

      // The sway reads the legs for the hips' height only; the legs stand
      // on the entry's feet through their own channels.
      {
        channels: ["leftLeg", "rightLeg"],
        start: 0,
        end: duration,
        write: (
          posture: IAutoMovieMotionHumanPosture,
        ): IAutoMovieMotionHumanPosture => ({
          ...posture,
          limbs: { ...posture.limbs, ...legsAt() },
        }),
      },
    ],
  });
  const plan = composed.value;
  if (plan === null) return noHumanMotionValue(composed);

  // Both feet stay planted through the absorb.
  function plant(part: AbsorbPlantPart): IAutoMovieMotionHumanContactWindow {
    return {
      part,
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    };
  }
  return {
    ...composed,
    value: {
      ...plan,
      contacts: plan.end === 0 ? [] : [plant("leftFoot"), plant("rightFoot")],
      physicalWindow: speed === 0 || plan.end === 0 ? null : { start: 0, end: plan.end },
    },
  };
}
