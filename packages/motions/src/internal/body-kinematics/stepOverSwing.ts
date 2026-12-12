import {
  AutoMovieEngineAnkleDorsiflexion,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import { prepareHumanFootRotation } from "../foot-support/prepareHumanFootRotation";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import type { IPlan as IStepOverPathPlan } from "../foot-support/step-over-path/IPlan";
import { WALK_LEG_ANKLE } from "../locomotion/WALK_LEG_ANKLE";
import { WALK_LEG_PLANTAR } from "../locomotion/WALK_LEG_PLANTAR";
import {
  prepareWalkLegAnkleRange,
} from "../locomotion/prepareWalkLegAnkleRange";
import { prepareWalkLegLean } from "../locomotion/prepareWalkLegLean";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import { humanPostureHeading } from "./humanPostureHeading";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";
import type { ILeg } from "./step-over-swing/ILeg";
import type { IPrepared as IStepOverSwingPrepared } from "./step-over-swing/IPrepared";
import type { IScope as IStepOverSwingScope } from "./step-over-swing/IScope";
import type { ISwingAttitude } from "./step-over-swing/ISwingAttitude";
import { SWING_CLEARANCE_PASSES } from "./step-over-swing/SWING_CLEARANCE_PASSES";
import type { Swing as StepOverSwingSwing } from "./step-over-swing/Swing";

/**
 * The free foot during a step over, from the hips lowered to its supports.
 * Fit its ankle and toe attitude, turn the trail landing about its ball,
 * and raise or advance the free sole where it needs obstacle clearance.
 * Parameter scope: What the plan's swing is corrected from.
 * Returns: The swing's correction of a posture at a second.
 */
export function stepOverSwing(
  scope: IStepOverSwingScope,
): IStepOverSwingPrepared {
  const {
    body,
    lead,
    trail,
    yaw,
    end,
    windows,
    landingRocker,
    prepareSmooth,
    footAt,
    needed,
    requested,
    observe,
    arrival,
  }: IStepOverSwingScope = scope;
  const trailToes: `${AutoMovieHumanSide}Toes` = `${trail}Toes`;
  const leadToes: `${AutoMovieHumanSide}Toes` = `${lead}Toes`;
  function prepareLeg(side: AutoMovieHumanSide): ILeg {
    const { start, end: last }: IStepOverPathPlan["windows"][AutoMovieHumanSide] =
      windows[side];
    return {
      side,
      start,
      end: last,
      limb: side === "left" ? "leftLeg" : "rightLeg",
      landing: prepareSmooth((start + last) / 2, last),
      resolve: prepareResolveHumanPosture(body, requested[side]),
      sockets: prepareHumanFootSockets(body, side),
      observe: observe[side],
      needed: needed[side],
    };
  }
  const leadDeparture: IAutoMovieMotionHumanFoot.IPlacement =
    footAt[lead](windows[lead].start).placement;
  const leadLeg: ILeg = prepareLeg(lead);
  const trailLeg: ILeg = prepareLeg(trail);
  const hipsAt: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const rangeOf: ReturnType<typeof prepareWalkLegAnkleRange> =
    prepareWalkLegAnkleRange(body);
  const arrivalRotation: IAutoMovieQuaternion = arrival.limbs[trailLeg.limb]!.rotation!;
  const arrivalHip: IAutoMovieVector3 = hipsAt(
    arrival.root,
    humanPostureHeading(arrival),
    arrival.joints.hips,
  )[trail];
  const touchdown: number = Math.min(
    0,
    humanFootPitch(
      rangeOf(humanFootHeading(arrivalRotation))(
        arrivalHip,
        end[trail],
        arrivalRotation,
      ),
    ),
  );
  const leadHeading: number = humanFootHeading(leadDeparture.rotation);
  const leadLean: ReturnType<ReturnType<typeof prepareWalkLegLean>> =
    prepareWalkLegLean(body)(leadHeading);
  const turnLead: ReturnType<typeof prepareHumanFootRotation> =
    prepareHumanFootRotation(leadHeading, 0);
  const dorsalLimit: number =
    AutoMovieEngineAnkleDorsiflexion.unloaded - WALK_LEG_ANKLE;
  const plantarLimit: number = WALK_LEG_ANKLE - WALK_LEG_PLANTAR;
  const limit: number = AutoMovieEngineFilmTolerance.RIGID;
  // Round entry to both passive ankle limits on the safe side of the clamp.
  const lesserPitch: (a: number, b: number) => number =
    AutoMovieEngineMotionSampling.prepareSmoothMinimum(
      4 * AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE,
    );
  const lesserLift: (a: number, b: number) => number =
    AutoMovieEngineMotionSampling.prepareSmoothMinimum(
      AutoMovieEngineFilmTolerance.REFINEMENT / 2,
    );
  // Each pair can add at most one positional refinement when the limiting
  // socket changes. The two joins stay within the rigid bound at a plant.
  const lesser: (a: number, b: number) => number =
    AutoMovieEngineMotionSampling.prepareSmoothMinimum(
      4 * AutoMovieEngineFilmTolerance.REFINEMENT,
    );
  return { touchdown, correct: prepareCorrection };

  function prepareCorrection(
    channels?: readonly AutoMovieMotionHumanChannel[],
    lift?: Readonly<Record<AutoMovieHumanSide, (t: number) => number>>,
    measure?: AutoMovieHumanSide,
    leadToe?: (t: number) => number,
    observed?: (height: number) => void,
    missed?: (side: AutoMovieHumanSide, time: number, deficit: number) => void,
  ): ReturnType<StepOverSwingSwing> {
    const leadObserved: boolean =
      channels === undefined || channels.includes(leadLeg.limb);
    const trailObserved: boolean =
      channels === undefined || channels.includes(trailLeg.limb);
    return (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      footings: Record<
        AutoMovieHumanSide,
        ReturnType<IStepOverPathPlan["footAt"][AutoMovieHumanSide]>
      >,
      toes: Record<AutoMovieHumanSide, number>,
      hips: Record<AutoMovieHumanSide, IAutoMovieVector3>,
    ): IAutoMovieMotionHumanPosture => {
      const swinging: ILeg | undefined = !footings[lead].planted
        ? leadLeg
        : !footings[trail].planted
          ? trailLeg
          : undefined;
      if (swinging === undefined) return posture;
      const leg: ILeg = swinging;
      const { side, start: leaves, end: lands, limb, landing }: ILeg = leg;
      const requested: boolean = leg === leadLeg ? leadObserved : trailObserved;
      if (!requested) return posture;
      const hip: IAutoMovieVector3 = hips[side];
      const corrected: IAutoMovieMotionHumanPosture = {
        ...posture,
        limbs: { ...posture.limbs },
        joints: { ...posture.joints },
      };
      const goal: IAutoMovieHumanLimbGoal = posture.limbs[limb]!;
      const own: IAutoMovieQuaternion = footings[side].placement.rotation;
      const direction: ReturnType<typeof humanFootHeadingPitch> =
        humanFootHeadingPitch(own);
      let rotation: IAutoMovieQuaternion = own;
      if (side === trail) {
        // The folded trailing knee travels in the sagittal plane. Restore
        // the planted foot's toe-out with zero angular rate at each contact.
        const turn: number =
          Math.sin((Math.PI * (t - leaves)) / (lands - leaves)) ** 2;
        rotation = HumanFootRotation(
          direction.heading + AutoMovieEngineMath.wrapDegrees(yaw - direction.heading) * turn,
          direction.pitch,
        );
      }
      const trailRange:
        | ReturnType<ReturnType<typeof prepareWalkLegAnkleRange>>
        | undefined =
        side === trail ? rangeOf(humanFootHeading(rotation)) : undefined;
      const onto: number = side === trail ? landing(t) : 0;
      const heading: number = humanFootHeading(rotation);
      function range(point: IAutoMovieVector3): ISwingAttitude {
        if (trailRange !== undefined) {
          const ranged: IAutoMovieQuaternion = trailRange(hip, point, rotation);
          const passive: number = humanFootPitch(ranged);
          const pitch: number = passive + (touchdown - passive) * onto;
          return {
            rotation: onto === 0 ? ranged : HumanFootRotation(heading, pitch),
            pitch,
            extension: Math.max(0, -pitch),
          };
        }
        const shank: number = leadLean(hip, point);
        const plantarSafe: number = -lesserPitch(
          shank - plantarLimit,
          -direction.pitch,
        );
        const pitch: number = lesserPitch(dorsalLimit - shank, plantarSafe);
        // Use the same rounded dorsal limit for the toe extension and the
        // ankle. Their difference already vanishes at zero extension.
        return {
          rotation: pitch === direction.pitch ? rotation : turnLead(pitch),
          pitch,
          extension: plantarSafe - pitch,
        };
      }
      const ranged: ISwingAttitude = range(goal.point);
      // The trail foot steps down onto its ball, as one steps down into a
      // tub: where its unloaded ankle cannot hold the foot level under the
      // shank, the foot turns toes-down about the ball of its level
      // placement over the landing half, its toes extended to lie on the
      // floor, so the ball and not the ankle meets the landing.
      let start: IAutoMovieVector3 = goal.point;
      if (onto > 0 && ranged.pitch < 0)
        start = AutoMovieEngineVector3.prepareLerp(
          goal.point,
          landingRocker(goal.point, ranged.pitch, ranged.rotation).ankle,
        )(onto);
      const prescribedToe: number | undefined = side === lead
        ? leadToe?.(t)
        : undefined;
      function place(point: IAutoMovieVector3): void {
        const turned: ISwingAttitude = point === start ? ranged : range(point);
        if (side === lead)
          corrected.joints[leadToes] = [prescribedToe ?? turned.extension, 0, 0];
        else if (onto > 0)
          corrected.joints[trailToes] = [
            toes[trail] * (1 - onto) + turned.extension * onto,
            0,
            0,
          ];
        corrected.limbs[limb] = {
          ...goal,
          point,
          rotation: turned.rotation,
        };
      }
      function clearance(point: IAutoMovieVector3): number {
        place(point);
        const posed: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["pose"] =
          leg.resolve(corrected).pose;
        const bones: IAutoMovieResolvedBones = leg.observe(posed);
        let deficit: number = -Infinity;
        // The sockets come heel, ball and toe in the same order as `needed`.
        for (const [k, socket] of leg.sockets(bones).entries()) {
          const under: number = leg.needed[k]!(socket.point) - socket.point.y;
          deficit = k === 0 ? under : -lesser(-deficit, -under);
        }
        return deficit;
      }
      const prepared: number = lift?.[side](t) ?? 0;
      let height: number = start.y + prepared;
      let deficit: number = clearance(prepared === 0 ? start : { ...start, y: height });
      if (lift === undefined || side === measure) {
        // Measure the vertical correction with the passive ankle and toes
        // following the fitted shank. The complete span's allowance then
        // keeps the horizontal swing on one course.
        const target: number = limit - AutoMovieEngineFilmTolerance.REFINEMENT / 2;
        for (let pass = 0; pass < SWING_CLEARANCE_PASSES; ++pass) {
          const rise: number = -lesserLift(0, target - deficit);
          if (rise <= AutoMovieEngineFilmTolerance.REFINEMENT / 64) break;
          height += rise;
          deficit = clearance({ ...start, y: height });
        }
      }
      // A local observation feeds the span's preparation. Replay probes
      // still enforce the original rigid bound.
      if (lift !== undefined && side !== measure && deficit > limit)
        missed?.(side, t, deficit);
      observed?.(height - start.y);
      return corrected;
    };
  }
}
