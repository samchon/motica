import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBalance,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BALANCE_TOLERANCE } from "../balance-authoring/HUMAN_BALANCE_TOLERANCE";
import { prepareHumanBalanceCentre } from "../balance-reading/prepareHumanBalanceCentre";
import { prepare as humanPhysicsPrepare } from "../law/human-physics/prepare";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { motionClock } from "../phase-clock/motionClock";
import { prepareHumanSampledTrajectory } from "../posture-curves/sampling/prepareHumanSampledTrajectory";
import type { Event } from "./prepare-sit-balance/Event";
import type { ISeatDescent } from "./prepare-sit-balance/ISeatDescent";
import type { ISeatTrajectory } from "./prepare-sit-balance/ISeatTrajectory";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the backward socket travel that precedes seat contact. The absolute
 * event bounds include the preliminary foot placements while the lowering's
 * evaluator reads descent-local seconds.
 */
export function prepareSitBalance(props: ISeatDescent): IAutoMovieResult<ISeatTrajectory, IAutoMovieMotionError, null> {
  const {
    context,
    start,
    goal,
    yaw0,
    across,
    contact,
    descent,
    duration,
    prefix,
    lowered,
  }: ISeatDescent = props;
  const body: typeof context.body = context.body;
  // The weight stays over the feet until the seat takes it (Kralj, Jaeger
  // and Munih 1990): until a pendulum's time constant before contact
  // (Hof, Gazendam and Sinke 2005, the time the body needs to fall onto
  // the seat), the seat socket goes back only as far as keeps the centre
  // of mass where it stands over the feet, read in the world along the
  // heading so a change of the base under it does not move the mark,
  // solved by bisection at knots placed over that time and read between them
  // on a knot trajectory; over the last of it the socket comes back onto the seat, which
  // it reaches at contact.
  // The weight-over-the-feet trajectory is the balance option's
  // (`IAutoMovieMotionHumanBalance`); without it the seat socket goes
  // back on its own minimum-jerk progress and no centre of mass is read.
  const clock: IAutoMovieMotionClock = motionClock(duration, [
    { name: "commit", time: contact },
    { name: "seatContact", time: contact },
    { name: "seated", time: descent },
  ]);

  const total: number = prefix + duration;
  const timing: Parameters<typeof humanPhysicsPrepare>[3] = {
    end: total,
    events: clock.events().map(
      (event: Event): Event => ({
        ...event,
        time: prefix + event.time,
      }),
    ),
  };
  const window: IAutoMovieMotionHumanBalance.Window = humanPhysicsPrepare(
    context.params,
    { balance: { by: "hips" } },
    context.offset,
    timing,
    context.time,
    context.notice,
  );
  if (window !== null && window.by !== "hips")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "balance.by",
      value: window.by,
      reason:
        "sitting adjusts the hips over the planted feet before seat contact",
      fix: "give hips for balance.by",
    });
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const weightAt: (t: number) => number = prepareWeightAt(window);
  function freeTravel(t: number): number {
    return share(t / across);
  }
  if (window === null || window.start >= prefix + contact || window.end <= prefix)
    return { success: true, value: { clock, window, travel: freeTravel } };
  const fall: number = Math.min(
    contact,
    1 /
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFrequency(
        AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum(
          body.measure.hipHeight,
        ),
      ),
  );
  const held: number = contact - fall;
  if (held <= 0) return { success: true, value: { clock, window, travel: freeTravel } };
  const trajectory: (t: number) => number[] = ((): ((
    t: number,
  ) => number[]) => {
    const heading: IAutoMovieVector3 = {
      x: Math.sin((yaw0 * Math.PI) / 180),
      y: 0,
      z: Math.cos((yaw0 * Math.PI) / 180),
    };
    const centre: ReturnType<typeof prepareHumanBalanceCentre> =
      prepareHumanBalanceCentre(body);
    function ahead(t: number, back: number): number {
      return AutoMovieEngineVector3.dot(centre(lowered(t, back)), heading);
    }
    const stood: number = ahead(0, 0);

    // Keep every bracket trial and the original physical travel tolerance;
    // only this synchronous table construction borrows the shared readers.
    const way: number = Math.hypot(goal.x - start.x, goal.z - start.z);
    function balanced(t: number): number {
      const free: number = share(t / across);
      function behind(back: number): number {
        return ahead(t, back) - stood;
      }
      const far: number = behind(free);
      if (far >= 0) return free;
      const near: number = behind(0);
      if (near <= 0 || way <= 0) return 0;
      return AutoMovieEngineMath.bracketedRoot(
        (trial: number): number =>
          trial === 0 ? near : trial === free ? far : behind(trial),
        0,
        free,
        HUMAN_BALANCE_TOLERANCE / way,
      );
    }
    // The solved reaches are knots AutoKnots places over the window's part
    // of the held time (Vitenti et al. 2024, arXiv:2412.13423) to the
    // balance search's own resolution, the bisection's share
    // (`HUMAN_BALANCE_TOLERANCE` over the way), and are read from their
    // trajectory (`prepareHumanSampledTrajectory`, Flash and Hogan's minimum-jerk
    // path through them), so a read evaluates one quintic.
    return prepareHumanSampledTrajectory({
      start: Math.min(held, Math.max(0, window.start - prefix)),
      end: Math.min(held, Math.max(0, window.end - prefix)),
      sample: (t: number): number[] => [balanced(t)],
      tolerance: { kind: "absolute", absolute: HUMAN_BALANCE_TOLERANCE / way },
      step: HUMAN_ARM_TRAJECTORY_STEP,
    });
  })();
  function kept(t: number): number {
    return trajectory(Math.max(0, Math.min(held, t)))[0]!;
  }
  // Where the seat socket stands as the weight leaves the feet: the same at
  // every moment.
  const from: number = Math.min(share(held / across), kept(held));
  function travel(t: number): number {
    const free: number = share(t / across);
    const weight: number = weightAt(prefix + t);
    if (weight === 0 || t >= contact) return free;
    if (t <= held) return free + weight * (Math.min(free, kept(t)) - free);
    return free + weight * (from - free) * (1 - share((t - held) / fall));
  }
  return { success: true, value: { clock, window, travel } };
}
