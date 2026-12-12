import {
  AutoMovieEngineKinematics,
  AutoMovieEngineKinematicsJointRotation,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieJointAxes,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { prepareQuadrupedRigOrder } from "../quadruped-anatomy/prepareQuadrupedRigOrder";
import type { IQuadrupedRigOrder } from "../quadruped-anatomy/IQuadrupedRigOrder";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import type { IQuadrupedPosePlanState } from "./IQuadrupedPosePlanState";
import { QUADRUPED_POSE_PLAN_AXIALS } from "./QUADRUPED_POSE_PLAN_AXIALS";
import type { QuadrupedPosePlanGoal } from "./QuadrupedPosePlanGoal";
import type { QuadrupedPosePlanGoals } from "./QuadrupedPosePlanGoals";
import type { QuadrupedPosePlanLimbs } from "./QuadrupedPosePlanLimbs";
import type { QuadrupedPosePlanLowering } from "./QuadrupedPosePlanLowering";
import type { QuadrupedPosePlanRotation } from "./QuadrupedPosePlanRotation";

/**
 * Prepare shared world-goal lowering for the quadruped rigid tree.
 * @param rig The admitted tree used to prepare reader.
 * @param reader That same tree's independently prepared generic FK reader.
 * @returns A time-independent resolver; omitted limbs preview the axial goals
 * only.
 * @throws {RangeError} For mismatched vocabulary, unknown/incomplete goals,
 * degenerate directions or inadmissible rigid root.
 */
export function QuadrupedPoseAngles(
  rig: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>,
  reader: IAutoMovieArticulatedRigReader<AutoMovieArchetypeQuadrupedBody.Bone>,
): QuadrupedPosePlanLowering {
  // Each bone's node and axes, at the bone's place in the skeleton's bones.
  const nodes: (
    | IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>["bones"][number]
    | undefined
  )[] = [];
  // This posing path turns spherical joints only, on their own clinical axes.
  const decomposers: (
    | ((q: IAutoMovieQuaternion) => ReturnType<
        ReturnType<
          typeof AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation
        >
      >)
    | undefined
  )[] = [];
  // The distinct bone names the rig holds outside the skeleton's vocabulary.
  const strangers: string[] = [];
  let count: number = 0;
  for (const input of rig.bones) {
    const node: typeof input = structuredClone(input);
    node.rest.rotation = AutoMovieEngineQuaternion.normalize(
      node.rest.rotation,
    );
    if (node.joint.type !== "spherical")
      throw new RangeError(
        `Quadruped ${node.bone} poses a spherical joint, not ${node.joint.type}`,
      );
    const place: number | undefined =
      QUADRUPED_SKELETON_INDEX[node.bone];
    const normalized: IAutoMovieJointAxes =
      AutoMovieEngineKinematics.normalizeJointAxes(
        node.joint.axes,
        `${rig.id}/${node.bone}.axes`,
      );
    // A bone outside the vocabulary has no place, and a repeated one adds none.
    if (place === undefined) {
      if (!strangers.includes(node.bone)) strangers.push(node.bone);
      continue;
    }
    if (nodes[place] === undefined) ++count;
    decomposers[place] =
      AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
        normalized,
      );
    nodes[place] = node;
  }
  const order: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
    ...reader.bones,
  ];
  if (
    count + strangers.length !== order.length ||
    order.some(
      (bone: AutoMovieArchetypeQuadrupedBody.Bone): boolean =>
        nodes[QUADRUPED_SKELETON_INDEX[bone]] === undefined,
    )
  )
    throw new RangeError(
      "Quadruped pose lowering requires the reader's actual rig",
    );
  const whole: IAutoMovieArticulatedRigReader.IDemand = reader.demand();
  // The reader lists its links in its own order; every array here is at the skeleton's places.
  const places: IQuadrupedRigOrder = prepareQuadrupedRigOrder(reader.bones);
  return resolve;

  /**
   * Resolve one current set without retaining caller inputs or previous output.
   */
  function resolve(
    root?: IAutoMovieTransform,
    limbs?: QuadrupedPosePlanLimbs,
    axial?: QuadrupedPosePlanGoals,
  ): IQuadrupedPosePlanState {
    const placed: readonly (IAutoMovieTransform | undefined)[] = places.skeleton(
      whole.read(undefined, root),
    );
    // Each bone's goal, at the bone's place in the skeleton's bones.
    const goals: (QuadrupedPosePlanGoal | undefined)[] = [];
    let wanted: number = 0;
    for (const bone of QUADRUPED_POSE_PLAN_AXIALS) {
      const goal: QuadrupedPosePlanGoal | undefined = axial?.[bone];
      if (goal === undefined) continue;
      const place: number = QUADRUPED_SKELETON_INDEX[bone];
      if (goals[place] === undefined) ++wanted;
      goals[place] = structuredClone(goal);
    }
    if (limbs !== undefined) {
      for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
        const points: readonly IAutoMovieVector3[] = limbs[limb];
        if (points.length !== 5)
          throw new RangeError(
            `A quadruped pose requires all five ${limb} joints`,
          );
        const chain: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
          AutoMovieArchetypeQuadrupedBody.BONES[limb];
        for (let index: number = 0; index < chain.length; index++) {
          const place: number =
            QUADRUPED_SKELETON_INDEX[chain[index]!];
          if (goals[place] === undefined) ++wanted;
          goals[place] = {
            kind: "direction",
            direction: AutoMovieEngineVector3.subtract(
              points[index + 1]!,
              points[index]!,
            ),
          };
        }
      }
    }
    const joints: QuadrupedPosePlanRotation[] = [];
    if (wanted === 0) return { joints, frames: placed };
    const current: IAutoMovieQuaternion[] = [];
    const rootRotation: IAutoMovieQuaternion =
      root === undefined
        ? AutoMovieEngineQuaternion.identity()
        : AutoMovieEngineQuaternion.normalize(root.rotation);
    for (const bone of order) {
      const place: number = QUADRUPED_SKELETON_INDEX[bone];
      const node: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>["bones"][number] =
        nodes[place]!;
      const parent: IAutoMovieQuaternion =
        node.parent === null
          ? rootRotation
          : current[QUADRUPED_SKELETON_INDEX[node.parent]]!;
      const carried: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        parent,
        node.rest.rotation,
      );
      const goal: QuadrupedPosePlanGoal | undefined = goals[place];
      // A bar without a goal is carried.
      if (goal === undefined) {
        current[place] = carried;
        continue;
      }
      let desired: IAutoMovieQuaternion;
      if (goal.kind === "rotation") {
        const q: IAutoMovieQuaternion = goal.rotation;
        const length: number = Math.hypot(q.x, q.y, q.z, q.w);
        if (length <= 0)
          throw new RangeError(
            `Quadruped ${bone} needs a nonzero world rotation`,
          );
        desired = AutoMovieEngineQuaternion.normalize(q);
      } else if (goal.kind === "direction") {
        const unit: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          goal.direction,
        );
        if (AutoMovieEngineVector3.dot(unit, unit) <= 0)
          throw new RangeError(
            `Quadruped ${bone} needs a nonzero world direction`,
          );
        desired = AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineMath.rotationBetween(
            AutoMovieEngineQuaternion.rotateVector(carried, {
              x: 0,
              y: 1,
              z: 0,
            }),
            unit,
          ),
          carried,
        );
      } else {
        goal satisfies never;
        throw new RangeError(`Unknown quadruped ${bone} orientation goal`);
      }
      const local: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(node.rest.rotation),
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.inverse(parent),
          desired,
        ),
      );
      joints[place] = decomposers[place]!(local);
      current[place] = desired;
    }
    return { joints, frames: places.skeleton(whole.read(places.reader(joints), root)) };
  }
}
