import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { prepareHumanArmObstacles } from "../../arm-clearance/HumanArmClearance";
import { readHumanArmObstacleBones } from "../../arm-clearance/obstacles/readHumanArmObstacleBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareArm as autoMovieMotionHumanAuditTanglePrepareArm } from "../../collider-audit/auto-movie-motion-human-audit-tangle/prepareArm";
import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import { prepareHumanCollidersPlaced } from "../../collider-placement/prepareHumanCollidersPlaced";
import { prepareHumanArmOvershoot } from "../kinematics/prepareHumanArmOvershoot";
import type { IPrepareHumanArmRoomRead } from "./IPrepareHumanArmRoomRead";

/**
 * One arm's room (`HumanArmClearance.room`) read for many joint angles of that
 * arm in one pose: a search that turns only the arm (a swing's added abduction)
 * reads the same number for each candidate as `room` does, while the rest of
 * the body is posed and placed once.
 *
 * The pose's bones are read once. Each candidate then writes the arm's three
 * joints over the pose in a fixed slot layout for the engine's overlay reader
 * (`preparePoseOverlay`), which binds its edit schedule once per pose and
 * recomposes only the bones below the shoulder (ozz-animation `744eb9d`,
 * `src/animation/runtime/local_to_model_job.cc:LocalToModelJob::Run`, MIT).
 * Only those moved bone slots and their collider placements are updated and
 * restored per candidate; every other bone and placed segment stays untouched.
 * Reentrant public getters are isolated before touching the scratch workspace.
 * Parameter body: The body.
 * Parameter side: The arm.
 * Returns: The stage of one pose: the pose, where the trunk, the legs and the
 * other arm are read, once; another body's placed colliders in the arm's way,
 * none when absent; what each of the two readings may keep, degrees, none when
 * absent; the pose's bones and placed segments, where the caller holds them for
 * this very pose's values (`prepareHumanArmSwing`'s second arm, posed as the first
 * left it), read here when absent; and an optional decision boundary, over
 * which a witness suffices and without which the complete numeric maximum is
 * returned. Its reader gives the room of the arm at given joint angles,
 * degrees, as `HumanArmClearance.room` reads it.
 */
export function prepareHumanArmRoom(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  pose: IAutoMoviePose,
  others?: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  baseline?: IAutoMovieMotionHumanArmClearance.IBaseline,
  read?: IPrepareHumanArmRoomRead,
  threshold?: number,
) => (
  arm: IAutoMovieMotionHumanArmClearance.IArm,
  compareBase?: boolean,
) => number {
  const upper: AutoMovieHumanoidBone = `${side}UpperArm`;
  const lower: AutoMovieHumanoidBone = `${side}LowerArm`;
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const elbow: number = AutoMovieEngineBoneIndex[lower];
  const wrist: number = AutoMovieEngineBoneIndex[hand];

  // The bones the arm's joints move: the shoulder's subtree.
  function subtree(bone: AutoMovieHumanoidBone): AutoMovieHumanoidBone[] {
    const children = body.topology.children[AutoMovieEngineBoneIndex[bone]];
    return [
      bone,
      ...[...(children ?? [])]
        .reverse()
        .flatMap((child): AutoMovieHumanoidBone[] => subtree(child.bone)),
    ];
  }
  const moved: AutoMovieHumanoidBone[] = subtree(upper);
  const place: ReturnType<typeof prepareHumanCollidersPlaced> =
    prepareHumanCollidersPlaced(body, moved);
  const bonesOf = preparePoseBones(body);
  const placement = prepareHumanColliderPlacement(body);
  const matches = prepareMatchesHumanArmRoom(side);
  const tangle: ReturnType<typeof autoMovieMotionHumanAuditTanglePrepareArm> =
    autoMovieMotionHumanAuditTanglePrepareArm(body, side);
  const other: readonly AutoMovieHumanSide[] = [
    side === "left" ? "right" : "left",
  ];
  const obstacles = prepareHumanArmObstacles(body, other);
  const fixedObstacles: boolean = readHumanArmObstacleBones(other).every(
    (bone: AutoMovieHumanoidBone): boolean => !moved.includes(bone),
  );
  return (
    pose: IAutoMoviePose,
    others: readonly IAutoMovieMotionHumanColliders.IPlaced[] = [],
    baseline: IAutoMovieMotionHumanArmClearance.IBaseline = {
      forearm: 0,
      segments: 0,
    },
    read?: IPrepareHumanArmRoomRead,
    threshold?: number,
  ) => {
    // Which of the arm's three joints the pose carries: only those are written,
    // in a fixed slot order so `preparePoseOverlay` binds its edit schedule once.
    const carriedBones: AutoMovieHumanoidBone[] = [];
    const carriedSlots: (0 | 1 | 2)[] = [];
    if (pose.joints.some(
      (j: IAutoMovieJointPose): boolean => j.bone === upper,
    )) {
      carriedBones.push(upper);
      carriedSlots.push(0);
    }
    if (pose.joints.some(
      (j: IAutoMovieJointPose): boolean => j.bone === lower,
    )) {
      carriedBones.push(lower);
      carriedSlots.push(1);
    }
    if (pose.joints.some(
      (j: IAutoMovieJointPose): boolean => j.bone === hand,
    )) {
      carriedBones.push(hand);
      carriedSlots.push(2);
    }
    const matched: (arm: IAutoMovieMotionHumanArmClearance.IArm) => boolean =
      matches(pose);

    // The body as the pose puts it, read and placed once.
    const base: IAutoMovieResolvedBones = read?.bones ?? bonesOf(pose);
    const placed: IAutoMovieMotionHumanColliders.IPlaced[] =
      read?.placed ?? placement(base);
    const overshoot: ReturnType<typeof prepareHumanArmOvershoot> =
      prepareHumanArmOvershoot(body, side, others, false);
    const slots: readonly number[] = placed.flatMap(
      (segment: IAutoMovieMotionHumanColliders.IPlaced, index: number): number[] =>
        moved.includes(segment.bone) ? [index] : [],
    );
    // Only poses in the edited subtree change during the search.
    const forearmRoom: ReturnType<typeof overshoot> | undefined =
      fixedObstacles ? overshoot(obstacles(base, placed)) : undefined;

    const exceeded: ((degrees: number) => boolean) | undefined =
      threshold === undefined
        ? undefined
        : (degrees: number): boolean => degrees - baseline.segments > threshold;
    function measure(
      bones: IAutoMovieResolvedBones,
      current: readonly IAutoMovieMotionHumanColliders.IPlaced[],
    ): number {
      const forearm: number =
        (forearmRoom ?? overshoot(obstacles(bones, current)))(
          bones[elbow]!.worldPosition,
          bones[wrist]!.worldPosition,
        ) - baseline.forearm;
      if (threshold !== undefined && forearm > threshold) return forearm;
      const segments: number =
        tangle(bones, current, exceeded) - baseline.segments;
      return Math.max(0, forearm, segments);
    }

    // When the pose carries none of the arm's joints, every candidate leaves
    // the pose unchanged and needs neither an overlay reader nor copies.
    let baseMeasure: number | undefined;
    const measureBase = (): number => (baseMeasure ??= measure(base, placed));
    if (carriedBones.length === 0) return measureBase;

    const fixed: ReturnType<
      IAutoMovieMotionHumanBody["poseResolution"]["preparePose"]
    > = body.poseResolution.preparePose(pose, moved);
    const movedIndices: readonly number[] = moved
      .map((bone: AutoMovieHumanoidBone): number => AutoMovieEngineBoneIndex[bone])
      .filter((index: number): boolean => base[index] !== undefined);
    const scratchEdits: IAutoMovieJointPose[] = carriedBones.map(
      (bone: AutoMovieHumanoidBone): IAutoMovieJointPose => ({
        bone,
        flexion: 0,
        abduction: 0,
        twist: 0,
      }),
    );
    const scratchBones: (IAutoMovieResolvedBone | undefined)[] = base.slice();
    const scratchPlaced: IAutoMovieMotionHumanColliders.IPlaced[] =
      placed.slice();
    let scratchBusy: boolean = false;

    return (
      arm: IAutoMovieMotionHumanArmClearance.IArm,
      compareBase?: boolean,
    ): number => {
      // Snapshot public tuple properties before touching reusable scratch so a
      // reentrant getter on `arm` runs in full isolation.
      const upperAngles: readonly [number, number, number] = [
        arm.upper[0],
        arm.upper[1],
        arm.upper[2],
      ];
      const lowerAngles: readonly [number, number, number] = [
        arm.lower[0],
        arm.lower[1],
        arm.lower[2],
      ];
      const handAngles: readonly [number, number, number] = [
        arm.hand[0],
        arm.hand[1],
        arm.hand[2],
      ];
      const snapshot: IAutoMovieMotionHumanArmClearance.IArm = {
        upper: upperAngles,
        lower: lowerAngles,
        hand: handAngles,
      };
      if (compareBase === true && matched(snapshot))
        return measureBase();
      const tuples: readonly (readonly [number, number, number])[] = [
        upperAngles,
        lowerAngles,
        handAngles,
      ];
      const ownScratch: boolean = !scratchBusy;
      if (ownScratch) scratchBusy = true;
      const edits: IAutoMovieJointPose[] = ownScratch
        ? scratchEdits
        : carriedBones.map(
            (bone: AutoMovieHumanoidBone, i: number): IAutoMovieJointPose =>
              record(bone, tuples[carriedSlots[i]!]!),
          );
      if (ownScratch)
        for (let i: number = 0; i < carriedSlots.length; ++i) {
          const angles: readonly [number, number, number] =
            tuples[carriedSlots[i]!]!;
          const target: IAutoMovieJointPose = edits[i]!;
          target.flexion = angles[0];
          target.abduction = angles[1];
          target.twist = angles[2];
        }
      const bones: (IAutoMovieResolvedBone | undefined)[] = ownScratch
        ? scratchBones
        : base.slice();
      const current: IAutoMovieMotionHumanColliders.IPlaced[] = ownScratch
        ? scratchPlaced
        : placed.slice();
      try {
        // The whole body's bones in their original order, only the moved
        // subtree slots replaced.
        const turned: IAutoMovieResolvedBones = fixed.resolveMap(edits);
        for (let i: number = 0; i < movedIndices.length; ++i) {
          const index: number = movedIndices[i]!;
          const frame: IAutoMovieResolvedBone | undefined = turned[index];
          if (frame !== undefined) bones[index] = frame;
        }

        // The whole body's placed segments in the profile's order, only the
        // subtree's slots replaced.
        const again: IAutoMovieMotionHumanColliders.IPlaced[] = place(bones);
        if (again.length !== slots.length)
          return measure(bones, placement(bones));
        for (let index: number = 0; index < slots.length; ++index)
          current[slots[index]!] = again[index]!;
        return measure(bones, current);
      } finally {
        if (ownScratch) {
          for (let i: number = 0; i < movedIndices.length; ++i) {
            const index: number = movedIndices[i]!;
            scratchBones[index] = base[index];
          }
          for (let i: number = 0; i < slots.length; ++i) {
            const slot: number = slots[i]!;
            scratchPlaced[slot] = placed[slot]!;
          }
          scratchBusy = false;
        }
      }
    };
  };
}

/**
 * A joint's record at an arm's angles.
 */
function record(
  bone: AutoMovieHumanoidBone,
  angles: readonly [number, number, number],
): IAutoMovieJointPose {
  return {
    bone,
    flexion: angles[0],
    abduction: angles[1],
    twist: angles[2],
  };
}

/**
 * Whether writing an arm back (`HumanArmClearance.posed`) leaves every record
 * of its three joints with the values it holds.
 */
function prepareMatchesHumanArmRoom(
  side: AutoMovieHumanSide,
): (
  pose: IAutoMoviePose,
) => (arm: IAutoMovieMotionHumanArmClearance.IArm) => boolean {
  const upper: AutoMovieHumanoidBone = `${side}UpperArm`;
  const lower: AutoMovieHumanoidBone = `${side}LowerArm`;
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  return (pose: IAutoMoviePose) => {
    const uppers: IAutoMovieJointPose[] = pose.joints.filter(
      (joint): boolean => joint.bone === upper,
    );
    const lowers: IAutoMovieJointPose[] = pose.joints.filter(
      (joint): boolean => joint.bone === lower,
    );
    const hands: IAutoMovieJointPose[] = pose.joints.filter(
      (joint): boolean => joint.bone === hand,
    );
    return (arm: IAutoMovieMotionHumanArmClearance.IArm): boolean =>
      uppers.every((joint): boolean => holds(joint, arm.upper)) &&
      lowers.every((joint): boolean => holds(joint, arm.lower)) &&
      hands.every((joint): boolean => holds(joint, arm.hand));
  };
}

/**
 * Whether a record holds an arm's angles.
 */
function holds(
  joint: IAutoMovieJointPose,
  angles: readonly [number, number, number],
): boolean {
  return (
    Object.is(joint.flexion, angles[0]) &&
    Object.is(joint.abduction, angles[1]) &&
    Object.is(joint.twist, angles[2])
  );
}
