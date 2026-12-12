import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSolvePhysicalArticulationTargets,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalSwingReference } from "../../physics/AutoMovieEnginePhysicalSwingReference";
import { prepareProjectPhysicalJointRotation } from "../physical-joint-targets/prepareProjectPhysicalJointRotation";
import { prepareSolvePhysicalArticulationTargets } from "../physical-joint-targets/prepareSolvePhysicalArticulationTargets";
import { preparePhysicalSupportPoint } from "../physical-shape-reads/preparePhysicalSupportPoint";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import {
  inverse,
  multiply,
  normalize,
  prepareAxisAngle,
  rotateVector,
} from "../rotation/quaternion";
import { mapAvailableResult } from "../validation-shared/mapAvailableResult";
import {
  add as addVector3,
  length as lengthVector3,
  normalize as normalizeVector3,
  subtract,
} from "../vectors/vector3";
import { preparePhysicalSwingReferenceCompose } from "./preparePhysicalSwingReferenceCompose";

export function preparePhysicalSwingReferencePose(
  fixed: Pick<
    AutoMovieEnginePhysicalSwingReference.IPoseInput,
    "profile" | "chain" | "localPoint" | "iterations" | "tolerance"
  >,
): (
  moment: Omit<
    AutoMovieEnginePhysicalSwingReference.IPoseInput,
    "profile" | "chain" | "localPoint" | "iterations" | "tolerance"
  >,
) => IAutoMovieResult<AutoMovieEnginePhysicalSwingReference.IPoseResult, IAutoMoviePhysicalSimulationError, AutoMovieEnginePhysicalSwingReference.IPoseResult | null> {
  const { profile, chain, localPoint, iterations, tolerance } = fixed;
  const root: string = chain[0]!;
  const foot: string = chain[chain.length - 1]!;
  const first: IAutoMoviePhysicalJoint | undefined = profile.joints.find(
    (joint) => joint.child === root,
  );
  const children: Map<string, IAutoMoviePhysicalJoint[]> = new Map();
  for (const joint of profile.joints) {
    const next: IAutoMoviePhysicalJoint[] | undefined = children.get(
      joint.parent,
    );
    if (next === undefined) children.set(joint.parent, [joint]);
    else next.push(joint);
  }
  const joints: IAutoMoviePhysicalJoint[] = [];
  const seen: Set<string> = new Set([root]);
  if (first !== undefined) joints.push(first);
  // Composition needs the parent pose even when joints are declared out of order.
  const subtree: string[] = [root];
  for (const parent of subtree)
    for (const joint of children.get(parent) ?? []) {
      if (seen.has(joint.child)) continue;
      seen.add(joint.child);
      joints.push(joint);
      subtree.push(joint.child);
    }
  const ankle: IAutoMoviePhysicalJoint | undefined = joints.find(
    (joint: IAutoMoviePhysicalJoint): boolean => joint.child === foot,
  );
  // A chain the profile's joints do not carry is refused when it is fitted.
  if (first === undefined || ankle === undefined)
    return () => refusePhysicalSimulation({
      kind: "relationship", path: "$input.chain", value: chain,
      expected: "a carried swing chain with a parent and a reachable ankle joint",
      reason: "The swing chain cannot follow its declared physical profile.",
      fix: "Select a complete parent-to-ankle chain from the profile.",
    });
  const { parent } = first;
  const chainBones: ReadonlySet<string> = new Set(chain);
  const composeChain = preparePhysicalSwingReferenceCompose(
    joints.filter((joint: IAutoMoviePhysicalJoint): boolean =>
      chainBones.has(joint.child),
    ),
  );
  const composeBelow = preparePhysicalSwingReferenceCompose(
    joints.filter(
      (joint: IAutoMoviePhysicalJoint): boolean =>
        !chainBones.has(joint.child),
    ),
  );
  const ankleOf: (pose: IAutoMovieRigidTransform) => IAutoMovieVector3 =
    preparePhysicalSupportPoint(ankle.parentFrame.position);
  const hipOf: (pose: IAutoMovieRigidTransform) => IAutoMovieVector3 =
    preparePhysicalSupportPoint(first.parentFrame.position);
  const tipOf: (pose: IAutoMovieRigidTransform) => IAutoMovieVector3 =
    preparePhysicalSupportPoint(localPoint);
  const project: (rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion =
    prepareProjectPhysicalJointRotation(ankle);
  const ankleInverse: IAutoMovieQuaternion =
    inverse(ankle.childFrame.rotation);
  const lacks: ("x" | "y" | "z")[] = (["x", "y", "z"] as const).filter(
    (axis: "x" | "y" | "z"): boolean =>
      !ankle.axes.some((entry): boolean => entry.axis === axis),
  );
  const lacked: "x" | "y" | "z" | undefined =
    lacks.length === 1 ? lacks[0] : undefined;
  const above: string[] = chain.slice(0, -1);
  const solve = prepareSolvePhysicalArticulationTargets({ profile, bones: above });
  const endpoint: IAutoMovieVector3 = localPoint ?? { x: 0, y: 0, z: 0 };
  return (
    moment: Omit<
      AutoMovieEnginePhysicalSwingReference.IPoseInput,
      "profile" | "chain" | "localPoint" | "iterations" | "tolerance"
    >,
  ): IAutoMovieResult<AutoMovieEnginePhysicalSwingReference.IPoseResult, IAutoMoviePhysicalSimulationError, AutoMovieEnginePhysicalSwingReference.IPoseResult | null> => {
  // Each joint's world pose from its parent's and a relative rotation: the
  // seed's on the chain, the authored one below the foot.
    const start: Record<string, IAutoMovieRigidTransform> = composeBelow(
      composeChain({ ...moment.seed, [parent]: moment.base }, moment.seed),
      moment.authored,
    );
  // The ankle's centre at the planned foot pose, the foot's endpoint on the
  // goal.
    const footAt: IAutoMovieVector3 = subtract(
      moment.goal,
      rotateVector(moment.rotation, endpoint),
    );
    const centre: IAutoMovieVector3 = addVector3(
      footAt,
      rotateVector(moment.rotation, ankle.childFrame.position),
    );
  // The joints above the ankle bring the shank's ankle anchor to it.
    const solved = solve({
      targets: start,
      measure: (poses): number[] => {
        const anchor: IAutoMovieVector3 = ankleOf(poses[ankle.parent]!);
        return [anchor.x - centre.x, anchor.y - centre.y, anchor.z - centre.z];
      },
      iterations,
      tolerance,
    });
    return mapAvailableResult(solved, (solvedValue: IAutoMovieSolvePhysicalArticulationTargets.IResult): AutoMovieEnginePhysicalSwingReference.IPoseResult => {
      let out: Record<string, IAutoMovieRigidTransform> = {
        ...solvedValue.targets,
      };
    // The leg's swivel about the hip-to-ankle line leaves the ankle's centre
    // where it is and turns the shank about it: the hip's orientation follows
    // from the foot's (Kajita et al., Section 2.5), so the swivel is the one,
    // nearest the seed's, at which the foot's rotation relative to the shank
    // has no part about an axis the ankle lacks.
      const hip: IAutoMovieVector3 = hipOf(out[parent] ?? moment.base);
      const line: IAutoMovieVector3 = subtract(centre, hip);
      const planned: IAutoMovieQuaternion = multiply(
        moment.rotation,
        ankle.childFrame.rotation,
      );
      function wanted(
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
    ): IAutoMovieQuaternion {
        return multiply(
          inverse(
            multiply(poses[ankle!.parent]!.rotation, ankle!.parentFrame.rotation),
          ),
          planned,
        );
      }
      if (lacked !== undefined && lengthVector3(line) > 1e-9) {
        const reached: Readonly<Record<string, IAutoMovieRigidTransform>> = out;
        const turnOf: (angleDeg: number) => IAutoMovieQuaternion =
        prepareAxisAngle(normalizeVector3(line));
        function swivel(
        angle: number,
      ): Record<string, IAutoMovieRigidTransform> {
          const turn: IAutoMovieQuaternion = turnOf((angle * 180) / Math.PI);
          const poses: Record<string, IAutoMovieRigidTransform> = {
            ...reached,
          };
          for (const bone of above)
          poses[bone] = {
            position: addVector3(
              hip,
              rotateVector(
                turn,
                subtract(reached[bone]!.position, hip),
              ),
            ),
            rotation: normalize(
              multiply(turn, reached[bone]!.rotation),
            ),
          };
          return poses;
        }
        function missing(angle: number): number {
          const q: IAutoMovieQuaternion = wanted(swivel(angle));
          const sign: number = q.w < 0 ? -1 : 1;
          return sign * q[lacked!];
        }
      // The secant method from the seed's swivel, zero.
        let a: number = 0;
        let b: number = 0.05;
        const seedError: number = missing(a);
        let fa: number = seedError;
        let fb: number = missing(b);
        for (let i: number = 0; i < 12 && Math.abs(fb) > 1e-12; i++) {
          if (Math.abs(fb - fa) <= 1e-15) break;
          const next: number = b - (fb * (b - a)) / (fb - fa);
          [a, fa] = [b, fb];
          b = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, next));
          fb = missing(b);
        }
        if (Math.abs(fb) < Math.abs(seedError)) out = swivel(b);
      }
    // The ankle takes the planned foot's rotation relative to the shank,
    // admitted to its axes and limits; the foot hangs from the anchor.
      const shank: IAutoMovieRigidTransform = out[ankle.parent]!;
      const socket: IAutoMovieQuaternion = multiply(
        shank.rotation,
        ankle.parentFrame.rotation,
      );
      const relative: IAutoMovieQuaternion = project(wanted(out));
      const turned: IAutoMovieQuaternion = normalize(
        multiply(multiply(socket, relative), ankleInverse),
      );
      const standing: IAutoMovieRigidTransform = {
        position: subtract(
          ankleOf(shank),
          rotateVector(turned, ankle.childFrame.position),
        ),
        rotation: turned,
      };
      out = composeBelow({ ...out, [foot]: standing }, moment.authored);
      const result: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
        subtree.filter((bone) => Object.hasOwn(out, bone)).map((bone) => [
          bone,
          out[bone]!,
        ]),
      );
      const reached: IAutoMovieVector3 = tipOf(out[foot]!);
      const value: AutoMovieEnginePhysicalSwingReference.IPoseResult = {
        targets: result,
        residual: Math.hypot(
          reached.x - moment.goal.x,
          reached.y - moment.goal.y,
          reached.z - moment.goal.z,
        ),
      };
      return value;
    });
  };
}
