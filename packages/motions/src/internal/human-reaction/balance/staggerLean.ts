import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { WALK_REACH_EXTENSION } from "../../locomotion/WALK_REACH_EXTENSION";
import {
  prepareHumanFramePoint,
} from "../../reference-frames/prepareHumanFramePoint";
import type { StaggerBendAxis } from "./StaggerBendAxis";
import { STAGGER_PENDULUM } from "./stagger-bounds/STAGGER_PENDULUM";
import { STAGGER_REACTION } from "./stagger-bounds/STAGGER_REACTION";
import { STAGGER_TRANSFER } from "./stagger-bounds/STAGGER_TRANSFER";
import type { IStaggerLeanReading } from "./stagger-lean/IStaggerLeanReading";
import type { IStaggerLeanTrunk } from "./stagger-lean/IStaggerLeanTrunk";
import type { IStaggerLeanWalk } from "./stagger-lean/IStaggerLeanWalk";

/**
 * A stagger's trunk and the root that carries it.
 *
 * Both are prepared curves of the recovery's trajectories (`staggerRecover`).
 * The trunk bends about the hips against the fall, the hip strategy (Horak and
 * Nashner 1986, J Neurophysiol 55:1369; Hof 2007, J Biomech 40:451). Its angle
 * is the extrapolated centre of mass's lead `v / omega0` (Hof, Gazendam and
 * Sinke 2005) seen from the pendulum length `l`: `atan(|v| / (omega0 l))`.
 * The relation is provisional: neither source gives the trunk angle as a
 * function of the lead, and it has no fitted coefficient. Koolen et al.'s
 * reaction-mass relation does not apply: it pulls a capture point just
 * outside a base the body will not step from, and on a stepping recovery it
 * saturates the trunk at the hip's range and drags the feet.
 *
 * The tilt points opposite the lead, along and across the heading, the roll's
 * sign the one whose measured mass shift (`staggerKnots.bending`) points
 * across. The hip's extension (`walkReach.EXTENSION`) bounds it, and a
 * minimum-jerk share eases it in from the upright entry over the measured
 * reaction and weight shift (`staggerBounds.REACTION`,
 * `staggerBounds.TRANSFER`). The root carries the centre of mass less the
 * tilt's shift of it, so the displayed centre of mass keeps the pendulum's
 * trajectory.
 *
 * @param body The body.
 * @param entry The posture the push meets.
 * @param walk The centre of mass's travel, the extrapolated centre of mass on
 *   the floor and the entry's centre of mass, world metres, at seconds since
 *   the action's start.
 * @param bend The centre of mass's shift per sine of the trunk's pitch and
 *   roll, metres.
 * @returns The trunk's tilt, degrees, the upright root before any lowering,
 *   world metres, and the reaction's eased share from the entry (0 until the
 *   measured reaction, 1 once the weight shift is done), at a second.
 */
export function staggerLean(
  body: IAutoMovieMotionHumanActionContext["body"],
  entry: IAutoMovieMotionHumanActionContext["entry"],
  walk: IStaggerLeanWalk,
  bend: Record<StaggerBendAxis, IAutoMovieVector3>,
): (t: number) => IStaggerLeanReading {
  const forward: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.posture.yaw,
  })({ x: 0, y: 0, z: 1 });
  const across: IAutoMovieVector3 = { x: forward.z, y: 0, z: -forward.x };
  const length: number = STAGGER_PENDULUM * body.measure.hipHeight;
  const onset: number = STAGGER_REACTION.seconds;
  const rise: number = STAGGER_TRANSFER.seconds;
  const rolling: number =
    AutoMovieEngineVector3.dot(bend.roll, across) < 0 ? -1 : 1;
  const root: IAutoMovieVector3 = entry.posture.root;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  return (t: number): IStaggerLeanReading => {
    const travel: IAutoMovieVector3 = walk.trajectory(t);
    const xi: IAutoMovieVector3 = walk.extrapolated(t);

    // The lead v / omega0 of the extrapolated centre of mass over the centre.
    const lead: IAutoMovieVector3 = {
      x: xi.x - (walk.centre.x + travel.x),
      y: 0,
      z: xi.z - (walk.centre.z + travel.z),
    };
    const size: number = AutoMovieEngineVector3.length(lead);
    const ease: number = share(Math.min(1, Math.max(0, (t - onset) / rise)));
    const angle: number =
      size > 0
        ? ease *
          Math.min(
            WALK_REACH_EXTENSION,
            (Math.atan(size / length) * 180) / Math.PI,
          )
        : 0;
    function against(axis: IAutoMovieVector3): number {
      return size > 0 ? -AutoMovieEngineVector3.dot(lead, axis) / size : 0;
    }
    const trunk: IStaggerLeanTrunk = {
      pitch: angle * against(forward),
      roll: rolling * angle * against(across),
    };

    // The root carries the centre on its trajectory less the trunk's shift.
    const p: number = Math.sin((trunk.pitch * Math.PI) / 180);
    const r: number = Math.sin((trunk.roll * Math.PI) / 180);
    return {
      trunk,
      ease,
      root: {
        x: root.x + travel.x - bend.pitch.x * p - bend.roll.x * r,
        y: root.y,
        z: root.z + travel.z - bend.pitch.z * p - bend.roll.z * r,
      },
    };
  };
}
