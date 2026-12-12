import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceHold,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareReadHumanGrips } from "../human-contact-windows/prepareReadHumanGrips";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { humanTetherReach } from "./humanTetherReach";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/** Apply active tether constraints to rested prop frames in declaration order. */
export function prepareHumanTetherPull(
  self: IHumanPerformanceState,
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
): IHumanPreparedTetherPull {
  const { prop: target, tethered: tied }: IAutoMovieMotionHumanPerformanceState.IPropState =
    state;
  if (tied.length === 0)
    return { apply: (_t, rested): IAutoMovieRigidTransform => rested };
  const held: (t: number) => boolean = prepareHumanTetherCarried(
    self,
    target.subject,
  );
  function apply(
    t: number,
    rested: IAutoMovieRigidTransform,
    own: IAutoMovieMotionHumanPerformanceHold.IPropOwn | undefined,
    path: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[],
  ): IAutoMovieRigidTransform {
    // A driven line pulls only once paid in: before its articulation moves it
    // is the line let out, which a cast only pays out further. Read first, it
    // spares the near prop's frame for every read of a prop no line pulls.
    const pulling: readonly IHumanPullingTether[] = tied.flatMap(
      (line: IAutoMovieMotionHumanPerformanceState.ITethered): readonly IHumanPullingTether[] => {
        const paid: number | undefined = line.paid?.(t);
        return paid === undefined || paid > 0 ? [{ line, paid }] : [];
      },
    );
    if (pulling.length === 0 || held(t)) return rested;
    if (path.some((visit) => visit.subject === target.subject && visit.time === t))
      throw createHumanMotionAbort({
        structural: true,
        kind: "parameter",
        axis: "tether",
        value: target.subject,
        reason: `a line returns to ${target.subject} at ${t} s`,
        fix: "remove the cyclic dependency between active lines",
      });
    const visited: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[] = [
      ...path,
      { subject: target.subject, time: t },
    ];
    let placed: IAutoMovieRigidTransform = rested;
    for (const { line, paid } of pulling) {
      const length: number = line.out(paid ?? 0);
      const near: IAutoMovieVector3 = line.near(line.fromFrame(t, own, visited));
      const far: IAutoMovieVector3 = line.far(placed);
      if (AutoMovieEngineVector3.distance(near, far) <= length) continue;
      const moved: IAutoMovieVector3 = humanTetherReach(near, far, length);
      placed = {
        ...placed,
        position: AutoMovieEngineVector3.add(
          placed.position,
          AutoMovieEngineVector3.subtract(moved, far),
        ),
      };
    }
    return placed;
  }
  return { apply };
}

/** A line and the travel that makes it pull now. */
interface IHumanPullingTether {
  line: IAutoMovieMotionHumanPerformanceState.ITethered;
  paid: number | undefined;
}

/** A prop's prepared tether pull. */
interface IHumanPreparedTetherPull {
  apply: (
    t: number,
    rested: IAutoMovieRigidTransform,
    own: IAutoMovieMotionHumanPerformanceHold.IPropOwn | undefined,
    path: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[],
  ) => IAutoMovieRigidTransform;
}

/**
 * Whether a hand or a wear carries the prop at a second. A mount a launch
 * leaves is not read: a flight only pays the line out, so a line long enough
 * never pulls it, and one too short stops it.
 */
function prepareHumanTetherCarried(
  self: IHumanPerformanceState,
  subject: string,
): (t: number) => boolean {
  const grips: ReturnType<typeof prepareReadHumanGrips> = prepareReadHumanGrips(
    self,
    subject,
  );
  return (t: number): boolean =>
    grips().some(
      (g: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
        g.mount === undefined && g.start <= t && t < g.end,
    );
}
