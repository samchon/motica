import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanCarryHang,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Loads carried at the sides with the arms hanging, performed over a walk
 * (`AutoMovieMotionHumanChain.over`): a farmer's walk. Each hand that holds a
 * prop is let down until its arm hangs straight from the shoulder, just clear
 * of the thigh, and holds it there.
 *
 * Each hand's grip socket goes to the `hang` place (an arm hanging straight
 * from its shoulder, abducted just enough that the closed hand clears the
 * thigh's outer surface, read on the walk's posture each second so it rides
 * the body), reached by the reaching command (`AutoMovieMotionHumanReach.arm`)
 * over `SETTLE` seconds with the elbow hanging. The load pulls the arm
 * straight, so the goal takes the arm's whole length, and a hanging load
 * swings a little about where it hangs: anywhere within half a hand of it, as
 * `carry`'s one-handed hold allows. The props stay in the hands
 * (`AutoMovieMotionHumanCustody.prepareCarry`): the law grips them through its whole
 * length and leaves them held after.
 *
 * Events: `settled` once the loads hang, `SETTLE` seconds in, or halfway
 * through a carry shorter than two of them.
 */
export function carryHang(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarryHang.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanCarryHang.IParams = context.params;
  const duration: number = p.duration ?? SECONDS;
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!admitted.success) return admitted;
  // The loads settle over `SETTLE`, or half a shorter carry, and hang the rest.
  const settle: number = Math.min(SETTLE, duration / 2);
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<CarryInstant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "settle", length: settle, fixed: true, event: false },
        { name: "settled", length: duration - settle, fixed: true },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, admitted);
  const phases: IAutoMovieMotionHumanPhases<CarryInstant> = clock.value;
  const sides: AutoMovieHumanSide[] = (["left", "right"] as const).filter(
    (side: AutoMovieHumanSide): boolean => p[side] !== undefined,
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: sides.flatMap(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome[] => [
        AutoMovieMotionHumanReach.arm(context, {
          phases,
          side,
          stages: [
            {
              type: "goal",
              goal: {
                effector: { type: "hand", side, surface: "grip" },
                target: { type: "place", name: "hang", side },
                margin: { type: "share", share: 1 },
                tolerance: {
                  position: {
                    type: "ball",
                    radius: context.body.measure.handBreadth / 2,
                  },
                },
              },
              start: "settled",
              end: "end",
            },
          ],
          // The hand closes round the handle, as `carry`'s one-handed hold.
          shape: "fist",
          elbow: { type: "preset", preset: "hang" },
          // Over the walk, the arm alone lets the load down: the walk keeps
          // the root and the trunk.
          recourse: [],
        }),
        AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: p[side]!,
          sides: [side],
          start: "start",
          end: "end",
        }),
      ],
    ),
    interrupts: INTERRUPTS,
    overlay: true,
    decisive: "settled",
  }), admitted, clock);
}

/** The arms may be taken over at any time. */
const INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] = {
  any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
};

/** Seconds the arms take to let the loads down (provisional). */
const SETTLE: number = 0.5;

/** Default carry length in seconds (provisional for a farmer's walk set). */
const SECONDS: number = 3;

/**
 * The carry's instants.
 */
type CarryInstant = "start" | "settle" | "settled" | "end";
