import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineTie } from "../../animals/AutoMovieArchetypeEquineTie";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { endEquineTieArchetype } from "../equine-body-placement/endEquineTieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { UP } from "../world-axes/UP";
import { layerEquineLine } from "./layerEquineLine";

/** Tie an equid's lead to a ring and untie it. */
export function layerEquineTieArchetype<Id extends string, D extends string>(
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  lead: Id,
  length: number,
  tie: AutoMovieArchetypeEquineTie.ITie,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
  const phases: readonly AutoMovieArchetypeEquineTie.IPhase[] =
    tie.untie === undefined ? [tie.tie] : [tie.tie, tie.untie];
  if (
    tie.radius <= 0 ||
    tie.tether <= 0 ||
    tie.tether > length ||
    phases.some(
      (phase: AutoMovieArchetypeEquineTie.IPhase): boolean =>
        phase.carry <= 0 || phase.wraps < 1 || phase.wrap <= 0,
    ) ||
    (tie.untie !== undefined && tie.untie.from < endEquineTieArchetype(tie.tie))
  )
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "equine tie",
      axis: "tie",
      value: tie,
      reason: "A tie has a positive radius, a tether within the lead, phases with a positive carry, whole wraps and a positive wrap time, and an untie after the tie",
      fix: "Use a positive ring and tether and order the tie and untie phases.",
    });
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(tie.axis);
  const top: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    tie.ring,
    UP,
    tie.radius,
  );
  const knotted: number = endEquineTieArchetype(tie.tie);
  const loosed: number = tie.untie === undefined ? Infinity : tie.untie.from;
  function hanging(
    sample: AutoMovieArchetypeRide.ISample<Id, D>,
  ): IAutoMovieVector3 {
    return AutoMovieArchetypeFrame.compose(
      sample.placement,
      sample.archetype.affordance(lead).frame,
    ).translation;
  }
  const turn: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const jerk: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function round(turns: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      tie.ring,
      AutoMovieEngineQuaternion.rotateVector(
        turn(360 * turns),
        AutoMovieEngineVector3.subtract(top, tie.ring),
      ),
    );
  }
  function held(
    t: number,
    sample: AutoMovieArchetypeRide.ISample<Id, D>,
  ): IAutoMovieVector3 {
    if (t < tie.tie.from) return hanging(sample);
    if (t < knotted) return along(tie.tie, t, sample, false);
    if (t < loosed) return top;
    if (t < endEquineTieArchetype(tie.untie!)) return along(tie.untie!, t, sample, true);
    return hanging(sample);
  }
  // Tying carries the lead to the bar's top, then wraps; untying unwraps, then carries it back.
  function along(
    phase: AutoMovieArchetypeEquineTie.IPhase,
    t: number,
    sample: AutoMovieArchetypeRide.ISample<Id, D>,
    untying: boolean,
  ): IAutoMovieVector3 {
    const winding: number = phase.wraps * phase.wrap;
    function carried(share: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.prepareLerp(
        hanging(sample),
        top,
      )(jerk.share(share));
    }
    const local: number = t - phase.from;
    if (!untying)
      return local < phase.carry
        ? carried(local / phase.carry)
        : round(
            phase.wraps *
              jerk.share(
                (local - phase.carry) / winding,
              ),
          );
    return local < winding
      ? round(
          phase.wraps *
            (1 -
              jerk.share(
                local / winding,
              )),
        )
      : carried(1 - (local - winding) / phase.carry);
  }
  const laid: AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> = layerEquineLine(
    ride,
    lead,
    held,
    length,
    { from: knotted, to: loosed, length: tie.tether },
  );
  if (!laid.success) return laid;
  const value: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan: ride.plan,
    duration: Math.max(
      ride.duration,
      tie.untie === undefined ? knotted : endEquineTieArchetype(tie.untie),
    ),
    instants: [
      ...ride.instants,
      { time: tie.tie.from, label: "tie:start" },
      { time: knotted, label: "tie:knot" },
      ...(tie.untie === undefined
        ? []
        : [
            { time: tie.untie.from, label: "untie:start" },
            { time: endEquineTieArchetype(tie.untie), label: "untie:free" },
          ]),
    ].sort(
      (
        p: AutoMovieArchetypeRide.IRide<Id, D>["instants"][number],
        q: AutoMovieArchetypeRide.IRide<Id, D>["instants"][number],
      ): number => p.time - q.time,
    ),
    at: laid.value.at,
    frame: laid.value.frame,
  };
  return { success: true, value };
}
