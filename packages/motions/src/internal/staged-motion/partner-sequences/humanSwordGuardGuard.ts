import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordGuard,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";
import { planTracedStrikingBlade } from "../../striking-blade/planTracedStrikingBlade";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareStrikingHeldHand } from "../../striking-held/prepareStrikingHeldHand";
import { readStrikingHeldInterrupts } from "../../striking-held/readStrikingHeldInterrupts";
import { readStrikingRecoveryFactor } from "../../striking-timing/readStrikingRecoveryFactor";
import { HUMAN_SWORD_GUARD_GUARDS } from "./HUMAN_SWORD_GUARD_GUARDS";
import { humanSwordHeld } from "./humanSwordHeld";
import { humanSwordSetup } from "./humanSwordSetup";
import { humanSwordTimingSetting } from "./humanSwordTimingSetting";
import { prepareStagedPhrase } from "./prepareStagedPhrase";
import type { IStagedBladeLaw } from "../../weapon/IStagedBladeLaw";

/**
 * Take a guard and hold it: the hilt reaches the guard's place after the
 * setting time (`stroke`) and stays to the end.
 */
export const humanSwordGuardGuard: IStagedBladeLaw<IAutoMovieMotionHumanSwordGuard.IParams> =
  {
    name: "swordGuard",
    interrupts: readStrikingHeldInterrupts("stroke"),
    plan: (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordGuard.IParams>,
    ): ReturnType<typeof humanSwordSetup> => humanSwordSetup(context, (
      s: IAutoMovieMotionHumanSword.ISetup,
    ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> => {
      const set: number = 0.5 * readStrikingRecoveryFactor(context.skill);
      const length: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
        "duration", context.params.duration ?? 1,
        { kind: "range", minimum: 0, maximum: null, unit: "s" },
      );
      if (!length.success)
        return locateHumanFrameFailure(length, context.subject, context.offset);
      const duration: number = Math.max(set, length.value);
      const row: (typeof HUMAN_SWORD_GUARD_GUARDS)[IAutoMovieMotionHumanSwordGuard.Guard] =
        HUMAN_SWORD_GUARD_GUARDS[context.params.guard ?? "middle"];
      const hilt: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        s.shoulder,
        AutoMovieEngineVector3.scale(s.world(row.hilt), s.arm),
      );
      const forward: IAutoMovieVector3 = s.world({
        out: 0,
        up: 0,
        forward: 1,
      });
      // The guard's pose with the hilt stood `advance` forward of its row.
      const framed: ReturnType<typeof prepareStrikingHeldHand> =
        prepareStrikingHeldHand(
          s.tool,
          s.tool.length,
          s.world(row.point),
          s.world(row.edge),
        );
      function posed(
        advance: number,
      ): IAutoMovieMotionHumanStrikingHeld.IHandFrame {
        return framed(AutoMovieEngineVector3.addScaled(hilt, forward, advance));
      }
      const pose: IAutoMovieMotionHumanStrikingHeld.IHandFrame = posed(0);
      // The row places the hilt in arm lengths from the shoulder, which
      // knows nothing of the trunk's girth: on a deep trunk its fist lies in
      // the belly. The hilt keeps its row, and the guard admits it stood
      // forward of it, from the row itself as far as the arm reaches: the
      // far root of |hilt + forward d - shoulder| = arm. The arm planner
      // chooses how far, the nearest the row it admits (the stroke's
      // `family`).
      const from: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        hilt,
        s.shoulder,
      );
      const along: number = AutoMovieEngineVector3.dot(from, forward);
      const reach: number =
        -along +
        Math.sqrt(
          along * along -
            AutoMovieEngineVector3.dot(from, from) +
            s.arm * s.arm,
        );
      const entered: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        humanSwordHeld(context, s.tool.side);
      // The arm sets from its entry hold to the guard over its own travel
      // there, the hand's or the elbow's, as one admitted trajectory
      // (`planTracedStrikingBlade`).
      const phrase: ReturnType<typeof prepareStagedPhrase> = prepareStagedPhrase(context, {
        prepare: set,
        attack: 0,
        hold: duration - set,
        retract: 0,
      });
      if (!phrase.success) return phrase;
      const planned: ReturnType<typeof planTracedStrikingBlade> = planTracedStrikingBlade(
        context,
        {
          tool: s.tool,
          clock: phrase.value,
          path: (): IAutoMovieMotionHumanStrikingHeld.IHandFrame => pose,
          family: {
            key: `swordGuard:${s.tool.side}`,
            axes: [
              {
                from: 0,
                to: reach,
                resolution: HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000,
                unit: "m",
              },
            ],
            path: (values: readonly number[]): (() => IAutoMovieMotionHumanStrikingHeld.IHandFrame) => {
              const stood: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
                posed(values[0]!);
              return (): IAutoMovieMotionHumanStrikingHeld.IHandFrame =>
                stood;
            },
          },
          back: s.tool.length,
          support: s.support,
          advance: "none",
          line: forward,
          stay: true,
          stop: 1,
        },
        humanSwordTimingSetting(
          context,
          s.tool,
          entered,
          pose,
          pose,
          context.entry.posture,
        ),
      );
      return withContactWarnings(planned, phrase);
    }),
  };
