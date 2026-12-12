import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanStrikingAdvance,
  IAutoMovieMotionHumanSword,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";

import { prepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { prepareStrikingBladeShoulder } from "../../striking-blade/prepareStrikingBladeShoulder";
import { readStrikingHeldWristOffset } from "../../striking-held/readStrikingHeldWristOffset";
import { readStrikingTargetLine } from "../../striking-target/readStrikingTargetLine";
import { prepareStrikingAdvanceStance } from "../../striking-travel/prepareStrikingAdvanceStance";
import { readStrikingAdvanceTravel } from "../../striking-travel/readStrikingAdvanceTravel";
import { HUMAN_SWORD_REACH } from "./HUMAN_SWORD_REACH";

/**
 * Read an attack's target, line and advance: the target named, or with none a
 * stand-in opponent of the performer's own measure whose sternum lies
 * straight ahead where the landing part `back` behind the tool's working
 * point lands with the wrist at the arm's `REACH` from the shoulder, the
 * centre of the fencing target; and with no advance named the least that
 * reaches.
 */
export function humanSwordAim(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IAttack>,
  s: IAutoMovieMotionHumanSword.ISetup,
  back: number,
): IAutoMovieResult<IAutoMovieMotionHumanSword.IAim, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanSword.IAttack = context.params;
  if (p.feint !== undefined) {
    const fraction: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      "feint", p.feint, { kind: "range", minimum: 0, maximum: 1, unit: "", open: "both" },
    );
    if (!fraction.success)
      return locateHumanFrameFailure(fraction, context.subject, context.offset);
  }
  const root: IAutoMovieVector3 = context.entry.posture.root;
  const observed: ReturnType<ReturnType<typeof context.prepareAim>> | undefined =
    p.target === undefined ? undefined : context.prepareAim(p.target)(context.offset);
  if (observed?.success === false) return observed;
  const given: IAutoMovieVector3 | undefined = observed?.value.point;
  const line: IAutoMovieVector3 = readStrikingTargetLine(
    root,
    given ??
      AutoMovieEngineVector3.add(
        root,
        s.world({ out: 0, up: 0, forward: 1 }),
      ),
    context.entry.posture.yaw,
  );
  const yaw: number = AutoMovieEngineVector3.heading(line);

  // The arm's own bound is read at the wrist (`prepareReachableStrikingRoll`):
  // the landing part on the target, the tool on the line from the shoulder,
  // and the wrist behind it by the hand's own offset to the landing part,
  // `along` the tool and `aside` of it. The target lies within reach where
  // that wrist stands no farther from the shoulder than `REACH` of the arm.
  const held: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    readStrikingHeldWristOffset(s.tool, back),
    prepareOffset(context.body, s.tool.side, "grip")().point,
  );
  const along: number = AutoMovieEngineVector3.dot(held, s.tool.axis);
  const aside: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(
      held,
      AutoMovieEngineVector3.scale(s.tool.axis, along),
    ),
  );
  const arm: number = HUMAN_SWORD_REACH * s.arm;
  function within(
    candidate: IAutoMovieMotionHumanStrikingAdvance.Advance,
    travel: number = readStrikingAdvanceTravel(context, candidate),
  ): boolean {
    return (
      given === undefined ||
      Math.hypot(
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            given,
            prepareStrikingBladeShoulder(
              context,
              s.tool.side,
              candidate,
              line,
              travel,
            ),
          ),
        ) - along,
        aside,
      ) <= arm
    );
  }

  // With no advance named, the least one that reaches: none, step, lunge.
  const advance: IAutoMovieMotionHumanStrikingAdvance.Advance =
    p.advance ?? (within("none") ? "none" : within("step") ? "step" : "lunge");

  // An advance carries the body no farther than brings the target within
  // that reach: a lunge with a long blade at a near target is a short one.
  // The least travel that reaches is bisected on the advance's own posture;
  // one that reaches nothing at its full travel keeps it, and the arm's
  // reach then refuses.
  const full: number = readStrikingAdvanceTravel(context, advance);
  let travel: number = full;
  if (given !== undefined && advance !== "none" && within(advance, full)) {
    let lo: number = 0;
    let hi: number = full;
    if (within(advance, 0)) hi = 0;
    else
      for (let i: number = 0; i < HUMAN_SWORD_TRAVEL_BISECTIONS; i++) {
        const mid: number = (lo + hi) / 2;
        if (within(advance, mid)) hi = mid;
        else lo = mid;
      }
    travel = hi;
  }
  const reach: IAutoMovieVector3 = prepareStrikingBladeShoulder(
    context,
    s.tool.side,
    advance,
    line,
    travel,
  );
  const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  const drop: number = m.chestHeight - m.shoulderHeight;
  const far: number = along + Math.sqrt(Math.max(0, arm * arm - aside * aside));
  const value: IAutoMovieMotionHumanSword.IAim = {
    target:
      given ??
      AutoMovieEngineVector3.add(
        reach,
        s.world(
          {
            out: 0,
            up: drop,
            forward: Math.sqrt(Math.max(0, far * far - drop * drop)),
          },
          yaw,
        ),
      ),
    line,
    yaw,
    advance,
    travel,
    reach,
    posture:
      advance === "none"
        ? context.entry.posture
        : prepareStrikingAdvanceStance(context, s.tool.side, line)(travel, null),
  };
  return withContactWarnings({ success: true, value }, observed);
}

/**
 * The bisections of an advance's travel down to the least that reaches: the
 * full travel's 2^-20, under a micrometre.
 */
const HUMAN_SWORD_TRAVEL_BISECTIONS: number = 20;
