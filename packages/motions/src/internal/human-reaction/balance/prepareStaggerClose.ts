import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMinimumJerk,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { StaggerPendulum } from "./StaggerPendulum";
import {
  prepareStaggerCloseTrack,
} from "./prepare-stagger-close/prepareStaggerCloseTrack";
import {
  prepareStaggerPredicted,
} from "./prepare-stagger-close/prepareStaggerPredicted";
import {
  STAGGER_SETTLING_DISTANCE,
} from "./stagger-bounds/STAGGER_SETTLING_DISTANCE";
import { STAGGER_STEP_TIME } from "./stagger-bounds/STAGGER_STEP_TIME";
import { STAGGER_TIME_STEP } from "./stagger-bounds/STAGGER_TIME_STEP";
import {
  STAGGER_TRACKING_SHARE,
} from "./stagger-bounds/STAGGER_TRACKING_SHARE";
import { STAGGER_TRANSFER } from "./stagger-bounds/STAGGER_TRANSFER";
import {
  prepareNearestStaggerBearing,
} from "./stagger-nearest/prepareNearestStaggerBearing";
import {
  projectStaggerVectorToFloor,
} from "./stagger-pendulum/projectStaggerVectorToFloor";
import type { IStaggerRecovery } from "./stagger-recover/IStaggerRecovery";
import type {
  IStaggerRecoveryState,
} from "./stagger-recover/IStaggerRecoveryState";
import type {
  IStaggerRecoveryStep,
} from "./stagger-recover/IStaggerRecoveryStep";
import type {
  IStaggerRecoveryTrajectories,
} from "./stagger-recover/IStaggerRecoveryTrajectories";

/**
 * Prepare to close and settle a caught order.
 *
 * The closing foot is a capture step (Hof 2008). Over its swing the stepping
 * foot alone bears the body, its centre of pressure at the point of its
 * outline nearest the extrapolated centre of mass, which runs away from that
 * point as `e^(omega t)`. The foot closes where that trajectory puts it at
 * landing: at least the entry's stance width from the stepping foot, wider
 * where the extrapolated centre of mass lies further out on its side, and
 * fore or aft so the ankles' midpoint lies where the body stood over them at
 * entry. The swing takes its direction's measured step time, read for the
 * closing the caught point gives and again for the predicted one. The closing
 * foot loads over the measured weight shift, so the centre of pressure runs
 * from swing into settling without a jump.
 *
 * @param pendulum The pendulum.
 * @param righting How long the centre of pressure takes to carry the
 *   extrapolated centre of mass to rest, seconds.
 * @returns The reader of the close, by the state the catching steps left and
 *   the foot that stepped last: the recovery, or null when the closing
 *   landing leaves the extrapolated centre of mass outside the base or the
 *   settling does not bring it to rest.
 */
export function prepareStaggerClose(
  pendulum: StaggerPendulum,
  righting: number,
): (
  state: IStaggerRecoveryState,
  stepped: AutoMovieHumanSide,
) => IStaggerRecovery | null {
  const STEP: typeof STAGGER_TIME_STEP = STAGGER_TIME_STEP;
  const STEP_TIME: typeof STAGGER_STEP_TIME = STAGGER_STEP_TIME;
  const TRANSFER: typeof STAGGER_TRANSFER = STAGGER_TRANSFER;
  const SETTLED: typeof STAGGER_SETTLING_DISTANCE = STAGGER_SETTLING_DISTANCE;
  const TRACKING: typeof STAGGER_TRACKING_SHARE = STAGGER_TRACKING_SHARE;
  const flat: typeof projectStaggerVectorToFloor = projectStaggerVectorToFloor;
  const { centre, across, forward, entered, w }: StaggerPendulum = pendulum;
  function middle(
    feet: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement>,
  ): IAutoMovieVector3 {
    return flat(
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(feet.left.ankle, feet.right.ankle),
        0.5,
      ),
    );
  }

  // The centre over the entry's feet: where the middle of the ankles stood
  // under the centre of mass.
  const entryMiddle: IAutoMovieVector3 = middle(entered);
  const over: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    flat(centre),
    entryMiddle,
  );
  const loading: number = TRANSFER.seconds;
  const longest: number = righting + 20 / w;
  const grow: number = Math.exp(w * STEP);
  const halfGrowth: number = grow / 2;
  const decay: number = 1 / grow;
  const rate: number = righting * w;

  const { profile, share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const initial: IAutoMovieMinimumJerk.IProfile = profile(0);
  const first: number = initial.ds / rate;
  return (
    state: IStaggerRecoveryState,
    stepped: AutoMovieHumanSide,
  ): IStaggerRecovery | null => {
    const anchor: AutoMovieHumanSide = stepped;
    const closer: AutoMovieHumanSide = anchor === "left" ? "right" : "left";
    const stance: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(
        entered[closer].ankle,
        entered[anchor].ankle,
      ),
      across,
    );
    const caughtAt: IAutoMovieVector3 = pendulum.xi(state);
    const transferred: IStaggerRecoveryState = pendulum.transfer(
      state,
      anchor,
      loading,
    );
    const start: number = transferred.t;

    // The closing foot for an extrapolated centre of mass at its landing:
    // the middle of the ankles under it as the entry stood over its own,
    // never narrower than the entry's stance.
    const placed: IAutoMovieVector3 = transferred.feet[anchor].ankle;
    function closingFor(
      xi: IAutoMovieVector3,
    ): IAutoMovieMotionHumanFoot.IPlacement {
      const under: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        AutoMovieEngineVector3.add(centre, xi),
        over,
      );
      const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        under,
        flat(placed),
      );
      const side: number = stance >= 0 ? 1 : -1;
      const wide: number =
        side *
        Math.max(
          Math.abs(stance),
          2 * side * AutoMovieEngineVector3.dot(toward, across),
        );
      return {
        ankle: {
          ...AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.add(
              placed,
              AutoMovieEngineVector3.scale(across, wide),
            ),
            AutoMovieEngineVector3.scale(
              forward,
              2 * AutoMovieEngineVector3.dot(toward, forward),
            ),
          ),
          y: entered[closer].ankle.y,
        },
        rotation: entered[closer].rotation,
      };
    }
    function swingFor(closing: IAutoMovieMotionHumanFoot.IPlacement): number {
      return pendulum.bound(
        flat(
          AutoMovieEngineVector3.subtract(
            closing.ankle,
            transferred.feet[closer].ankle,
          ),
        ),
        STEP_TIME,
      );
    }

    // Over the swing the stepping foot alone bears, its centre of pressure
    // held where the weight shift left it (`StaggerPendulum.hold`), so xi -
    // p grows as e^(omega t).
    const xi0: IAutoMovieVector3 = pendulum.xi(transferred);
    const predicted: (t: number) => IAutoMovieVector3 = prepareStaggerPredicted(
      pendulum.pressure(transferred),
      xi0,
      w,
    );
    const closing: IAutoMovieMotionHumanFoot.IPlacement = closingFor(
      predicted(swingFor(closingFor(xi0))),
    );
    const swung: IStaggerRecoveryState = pendulum.hold(
      transferred,
      swingFor(closing),
    );
    const steps: IStaggerRecoveryStep[] = [
      ...swung.steps,
      {
        side: closer,
        from: swung.feet[closer],
        to: closing,
        start,
        land: swung.t,
      },
    ];
    const feet: Record<
      AutoMovieHumanSide,
      IAutoMovieMotionHumanFoot.IPlacement
    > = { ...swung.feet, [closer]: closing };
    const closed: IStaggerRecoveryState = {
      feet,
      phases: swung.phases,
      steps,
      s: swung.s,
      v: swung.v,
      t: swung.t,
    };

    // Hof: the body is held only with its extrapolated centre of mass inside
    // the base the two feet now make.
    if (!pendulum.captured(closed)) return null;

    // Then the centre of pressure carries the extrapolated centre of mass
    // over the righting to where the body stood over its feet: the
    // extrapolated centre of mass tracks a minimum-jerk trajectory there from
    // where the close left it, the centre of pressure placed by the
    // divergent component's tracking law, p = xi - xi_ref' / omega +
    // `TRACKING` (xi - xi_ref) (Englsberger, Ott and Albu-Schaffer 2015,
    // IEEE Trans Robot 31:355), as near that as the base holds it; xi' =
    // omega (xi - p), and the centre of mass follows, x' = omega (xi - x),
    // until both rest there.
    //
    // The closing foot takes no weight as it touches down: over the measured
    // weight shift (`TRANSFER`, the loading every landed foot gets) the
    // centre of pressure runs on a minimum-jerk share from where the swing
    // held it to where the tracking law puts it, so it never jumps.
    const rest: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      middle(feet),
      entryMiddle,
    );
    const landed: IAutoMovieVector3 = pendulum.pressure(closed);
    const begin: IAutoMovieVector3 = pendulum.xi(closed);
    const last: number = closed.t;
    const nearest: ReturnType<typeof prepareNearestStaggerBearing> =
      prepareNearestStaggerBearing(pendulum.bearing(closed, ["left", "right"]));
    const settle: IAutoMovieVector3[] = [closed.s];
    const drifting: IAutoMovieVector3[] = [begin];
    const pressing: IAutoMovieVector3[] = [];
    let x: IAutoMovieVector3 = closed.s;
    let e: IAutoMovieVector3 = begin;
    let rested: boolean = false;
    const travel: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      rest,
      begin,
    );
    const towardRest: (u: number) => IAutoMovieVector3 =
      AutoMovieEngineVector3.prepareLerp(begin, rest);
    // The landing's offset from the first aimed point, which the loading
    // carries off: the first step's aim, from the drift's start, where it
    // tracks nothing yet.
    const jump: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      landed,
      nearest(
        AutoMovieEngineVector3.subtract(
          begin,
          AutoMovieEngineVector3.scale(travel, first),
        ),
      ),
    );
    for (let i: number = 1; i * STEP <= longest; i++) {
      const reference: IAutoMovieMinimumJerk.IProfile =
        i === 1 && righting !== 0
          ? initial
          : profile(((i - 1) * STEP) / righting);
      const towards: IAutoMovieVector3 = towardRest(reference.s);
      const aimed: IAutoMovieVector3 = nearest(
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.subtract(
            e,
            AutoMovieEngineVector3.scale(travel, reference.ds / rate),
          ),
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(e, towards),
            TRACKING,
          ),
        ),
      );
      const p: IAutoMovieVector3 = nearest(
        AutoMovieEngineVector3.add(
          aimed,
          AutoMovieEngineVector3.scale(
            jump,
            1 -
              share(
                Math.min(1, ((i - 1) * STEP) / loading),
              ),
          ),
        ),
      );
      pressing.push(p);

      // The exact step with the centre of pressure held: xi - p grows as
      // e^(omega t), and x - p is half of it plus a part that decays.
      const z: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(e, p);
      const y: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(x, p);
      x = AutoMovieEngineVector3.add(
        p,
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.scale(z, halfGrowth),
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(
              y,
              AutoMovieEngineVector3.scale(z, 0.5),
            ),
            decay,
          ),
        ),
      );
      e = AutoMovieEngineVector3.add(p, AutoMovieEngineVector3.scale(z, grow));
      settle.push(x);
      drifting.push(e);
      if (
        i * STEP >= righting &&
        AutoMovieEngineVector3.distance(x, rest) <= SETTLED &&
        AutoMovieEngineVector3.distance(e, rest) <= SETTLED
      ) {
        rested = true;
        break;
      }
    }
    if (!rested) return null;
    const settled: number = last + (settle.length - 1) * STEP;
    const readers: IStaggerRecoveryTrajectories =
      pendulum.trajectories(closed);
    const travelAt: (t: number) => IAutoMovieVector3 =
      prepareStaggerCloseTrack(settle, last, STEP);
    const driftAt: (t: number) => IAutoMovieVector3 =
      prepareStaggerCloseTrack(drifting, last, STEP);
    return {
      steps,
      caught: caughtAt,
      settled,
      centre,
      trajectory: (t: number): IAutoMovieVector3 =>
        t >= last ? travelAt(t) : readers.trajectory(t),
      pressure: (t: number): IAutoMovieVector3 => {
        if (t >= last)
          return flat(
            AutoMovieEngineVector3.add(
              centre,
              pressing[
                Math.min(pressing.length - 1, Math.floor((t - last) / STEP))
              ]!,
            ),
          );
        return readers.pressure(t);
      },
      extrapolated: (t: number): IAutoMovieVector3 => {
        if (t >= last)
          return flat(AutoMovieEngineVector3.add(centre, driftAt(t)));
        return readers.extrapolated(t);
      },
    };
  };
}
