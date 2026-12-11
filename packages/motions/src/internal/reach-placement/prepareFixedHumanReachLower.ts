import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanAuditHeldSole } from "../floor-contact-audit/prepareHumanAuditHeldSole";
import { prepareHumanGroundFrame } from "../floor-contact-audit/prepareHumanGroundFrame";
import type { prepareFitHumanFixedWrist } from "../hand-kinematics/prepareFitHumanFixedWrist";
import { HUMAN_MOTION_AUDIT_LIMITS } from "../human-motion-verdict/HUMAN_MOTION_AUDIT_LIMITS";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { contactWindowSocket } from "../law/contactWindowSocket";
import { readHumanAuditSampleTimes } from "../motion-audit-timing/readHumanAuditSampleTimes";
import { humanOutgoingTrackSecond } from "../prepared-track-sampling/humanOutgoingTrackSecond";
import { prepareHumanLegPlantTrack } from "../prepared-tracks/prepareHumanLegPlantTrack";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { humanTrunkPoseKneeInclineReach } from "../trunk-pose/humanTrunkPoseKneeInclineReach";
import { prepareHumanTrunkPoseKneeAngles } from "../trunk-pose/prepareHumanTrunkPoseKneeAngles";
import type { HumanReachTrajectoryRead } from "./HumanReachTrajectoryRead";
import type { IPlant } from "./prepare-fixed-human-reach-lower/IPlant";
import { prepareCheckHumanReach } from "./prepareCheckHumanReach";

/**
 * The flat-heel knee crouch read at its full share. Its anatomical shank and
 * thigh tilts move the hips together over the declared foot plants. Test
 * flexion and inclination in increasing order within the crouch's domain,
 * since an attitude may be admitted only inside that domain. The first
 * admitted pose supplies the same crouch command and clock to the reach.
 */
export function prepareFixedHumanReachLower(
  context: IAutoMovieMotionHumanActionContext,
  side: "left" | "right",
  wrist: ReturnType<typeof prepareFitHumanFixedWrist>,
): (
  window: Omit<
    IAutoMovieMotionHumanTrunk.ICrouch<string>,
    "back" | "depth" | "legs" | "pitch"
  >,
  time: number,
  baseTime: number,
  reach: number,
  read: HumanReachTrajectoryRead,
) => IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> | undefined {
  const { body, entry } = context;
  const assemble = prepareAssembleHumanPosture(body);
  const check = prepareCheckHumanReach(body, `${side}Arm`);
  return (window, time, baseTime, reach, read) => {
    if (entry.base.kind !== "standing") return undefined;
    const shown = body.poseResolution.resolveMap(entry.pose);
    const support = new Map<"leftLeg" | "rightLeg", IPlant>();
    for (const foot of ["left", "right"] as const) {
      const contact = entry.supports.find(
        ({ part, kind }) => part === `${foot}Foot` && kind === "plant",
      );
      if (contact?.support.kind !== "ground") return undefined;
      const local = AutoMovieEngineRigidTransform.prepareLocalPoint(
        prepareHumanGroundFrame(contact.support),
      );
      const height = (point: IAutoMovieVector3): number => local(point).y;
      const entered = prepareHumanAuditHeldSole(
        body,
        foot,
        contact.socket,
        height,
      )(shown);
      const declared = contactWindowSocket(contact.socket);
      const named = entered.key === "contact" ? undefined : entered.key;
      const held = prepareHumanAuditHeldSole(
        body,
        foot,
        contact.socket ?? named,
        height,
      );
      const offset =
        named === undefined
          ? undefined
          : prepareHumanFootOffset(body, foot, named);
      const socket = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
        declared?.type === "point"
          ? declared.point
          : offset!(posture.joints[`${foot}Toes`]?.[0]);
      const anchor = local(entered.point);
      const sole = AutoMovieMotionHumanFoot.prepareDisplayedSockets(body, foot);
      const holds = (bones: IAutoMovieResolvedBones): boolean => {
        const point = local(held(bones).point);
        return (
          Math.hypot(point.x - anchor.x, point.z - anchor.z) <=
            HUMAN_MOTION_AUDIT_LIMITS.slip &&
          Math.abs(point.y) <= HUMAN_MOTION_AUDIT_LIMITS.lift &&
          sole(bones).every(
            ({ point }) =>
              local(point).y >= -HUMAN_MOTION_AUDIT_LIMITS.floor,
          )
        );
      };
      support.set(`${foot}Leg`, { anchor: entered.point, socket, holds });
    }
    const ankle = AutoMovieMotionHumanDefaults.number(context, {
      key: "crouch.ankle",
    });
    const angles = prepareHumanTrunkPoseKneeAngles(
      ankle.value,
      "depth.degrees",
    );
    const neutral: ReturnType<typeof angles> = angles(0, 0, context.offset + time);
    if (!neutral.success) return neutral;
    const { hipRange, dorsiflexion }: typeof neutral.value = neutral.value;
    const joints = AutoMovieMotionHumanLimits.of(context).joints;
    const kneeLimit = Math.min(
      hipRange + dorsiflexion,
      joints.leftLowerLeg?.flexion.maximum ?? Infinity,
      joints.rightLowerLeg?.flexion.maximum ?? Infinity,
    );
    const pitchLimit = humanTrunkPoseKneeInclineReach();
    const step = AutoMovieEngineFilmTolerance.SITE_ATTITUDE;
    const pitches = Array.from(
      { length: Math.floor(pitchLimit / step) + 1 },
      (_, index) => index * step,
    );
    if (pitches.at(-1) !== pitchLimit) pitches.push(pitchLimit);
    function grips(posture: IAutoMovieMotionHumanPosture): boolean {
      const goal = read(posture, time);
      if (check(posture, goal.point).distance > reach) return false;
      const pose = assemble(posture).pose;
      context.work?.({
        kind: "fit",
        operation: "fitHumanLimb",
        command: "AutoMovieMotionHumanReach.arm",
      });
      return wrist(pose, goal, []).held;
    }
    function beneath(
      part: IAutoMovieMotionHumanPreparedPart,
    ): (t: number) => IAutoMovieMotionHumanPosture {
      return prepareHumanBeneath({
        ...context,
        beneath: [...(context.beneath ?? []), part],
      });
    }
    function released(
      part: IAutoMovieMotionHumanPreparedPart,
      posed: (at: number) => IAutoMovieMotionHumanPosture,
    ): ReadonlySet<"leftLeg" | "rightLeg"> {
      const releasedLegs = new Set<"leftLeg" | "rightLeg">();
      const displayed = new Map<number, IAutoMovieResolvedBones>();
      for (const track of part.tracks) {
        if (
          track.type !== "limb" ||
          (track.limb !== "leftLeg" && track.limb !== "rightLeg")
        )
          continue;
        const plant = support.get(track.limb)!;
        const times = new Set([
          baseTime,
          ...track.position.times,
          ...readHumanAuditSampleTimes(
            track.start,
            track.end,
            1 / HUMAN_ARM_TRAJECTORY_STEP,
          ),
        ]);
        for (const key of times) {
          const at = humanOutgoingTrackSecond(key, track.end);
          let bones = displayed.get(at);
          if (bones === undefined) {
            bones = body.poseResolution.resolveMap(assemble(posed(at)).pose);
            displayed.set(at, bones);
          }
          if (plant.holds(bones)) continue;
          releasedLegs.add(track.limb);
          break;
        }
      }
      return releasedLegs;
    }
    for (let knee = step; knee < kneeLimit; knee += step)
      for (const pitch of pitches) {
        const fitted: ReturnType<typeof AutoMovieMotionHumanTrunk.crouch> = AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: { type: "knee", degrees: knee, heels: "flat" },
          pitch,
        });
        if (!fitted.success) continue;
        const part: IAutoMovieMotionHumanPreparedPart = fitted.value;
        const posed = beneath(part);
        if (!grips(posed(baseTime))) continue;
        const unplanted = released(part, posed);
        if (unplanted.size === 0) return fitted;
        const trunk = beneath({
          ...part,
          tracks: part.tracks.filter((track) => track.type !== "limb"),
        });
        const corrected = {
          ...part,
          tracks: part.tracks.map((track) => {
            if (
              track.type !== "limb" ||
              (track.limb !== "leftLeg" && track.limb !== "rightLeg") ||
              !unplanted.has(track.limb)
            )
              return track;
            const { anchor, socket } = support.get(track.limb)!;
            return prepareHumanLegPlantTrack(body, track, trunk, anchor, socket);
          }),
        };
        const correctedAt = beneath(corrected);
        if (grips(correctedAt(baseTime)) && released(corrected, correctedAt).size === 0) {
          return { ...fitted, value: corrected };
        }
      }
    return undefined;
  };
}
