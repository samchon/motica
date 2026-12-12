import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineRigidTransform } from "../../math/AutoMovieEngineRigidTransform";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionFrame } from "../../motion/AutoMovieEngineMotionFrame";
import { MOTION_TRAJECTORY_INTEGRATION_STEP } from "../motion-trajectory/integration/MOTION_TRAJECTORY_INTEGRATION_STEP";
import { meanAttachedPair } from "./meanAttachedPair";
import { prepareCompose } from "./prepareCompose";
import { prepareDifference } from "./prepareDifference";
import { weightedQuaternionRow } from "./weightedQuaternionRow";

/**
 * Holds a frame in parents whose weights change over time, each at a fixed
 * offset.
 */
export function frameAttach(
  attachment: AutoMovieEngineMotionFrame.IAttachment,
): IAutoMovieResult.ISuccess<AutoMovieEngineMotionFrame.IAttached, AutoMovieEngineMotionFrame.IAttachmentError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionFrame.IAttachmentError> {
  const { child, time, parents } = attachment;
  if (!parents.length)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        cause: "parents",
        path: "$input.parents",
        value: 0,
        expected: "At least one parent frame.",
        reason: "No parent can carry the child frame.",
        fix: "Give at least one parent.",
        location: { filmTime: time },
      }],
    };
  const errors: AutoMovieEngineMotionFrame.IAttachmentError[] = [];
  const bases: IAutoMovieRigidTransform[] = [];
  for (const [index, parent] of parents.entries()) {
    if (parent.offset !== undefined) continue;
    const base: IAutoMovieRigidTransform = bases[index] ??= parent.frame(time);
    for (let i: number = 0; i < index; ++i) {
      const previous: IAutoMovieRigidTransform = bases[i] ??= parents[i]!.frame(time);
      if (!(Math.abs(AutoMovieEngineQuaternion.dot(previous.rotation, base.rotation)) <= 8 * Number.EPSILON))
        continue;
      errors.push({
        domain: "constraint",
        kind: "range",
        severity: "error",
        cause: "opposed",
        path: `$input.parents[${index}].offset`,
        value: 180,
        expected: "An explicit offset for an opposed parent frame.",
        reason: `Parent ${index} is half a turn away from parent ${i}.`,
        fix: "Give this parent's local offset.",
        location: { filmTime: time, point: base.position },
      });
      break;
    }
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  let rest: IAutoMovieRigidTransform | undefined;
  const offsets: IAutoMovieRigidTransform[] = parents.map(
    (parent: AutoMovieEngineMotionFrame.IParent, index: number): IAutoMovieRigidTransform =>
      parent.offset ?? AutoMovieEngineRigidTransform.prepareRelative(bases[index]!)(rest ??= child(time)),
  );
  const readers = parents.map(
    (parent: AutoMovieEngineMotionFrame.IParent, index: number) => ({
      frame: parent.frame,
      weight: parent.weight,
      compose: prepareCompose(offsets[index]!, "of"),
    }),
  );
  const budget = {
    maxEntries: Math.max(16, parents.length * 4),
    maxSweeps: 32,
    orthogonalityTolerance: 64 * Number.EPSILON,
  };
  const difference = prepareDifference(MOTION_TRAJECTORY_INTEGRATION_STEP);
  const transform: AutoMovieEngineMotionFrame.IAttached["transform"] =
    readers.length === 2 ? readPair : readMany;
  function readPair(t: number): IAutoMovieRigidTransform {
    const left = readers[0]!;
    const right = readers[1]!;
    const leftWeight: number = left.weight(t);
    const rightWeight: number = right.weight(t);
    const maximum: number = Math.max(leftWeight, rightWeight);
    if (maximum === 0) return child(t);
    const leftScaled: number = leftWeight / maximum;
    const rightScaled: number = rightWeight / maximum;
    if (leftScaled === 0) return right.compose(right.frame(t));
    if (rightScaled === 0) return left.compose(left.frame(t));
    const total: number = leftScaled + rightScaled;
    const a: number = leftScaled / total;
    const b: number = rightScaled / total;
    const first: IAutoMovieRigidTransform = left.compose(left.frame(t));
    const second: IAutoMovieRigidTransform = right.compose(right.frame(t));
    return {
      position: {
        x: a * first.position.x + b * second.position.x,
        y: a * first.position.y + b * second.position.y,
        z: a * first.position.z + b * second.position.z,
      },
      rotation:
        meanAttachedPair(first.rotation, a, second.rotation, b) ??
        readRotation([
          weightedQuaternionRow(first.rotation, a),
          weightedQuaternionRow(second.rotation, b),
        ]),
    };
  }
  function readMany(t: number): IAutoMovieRigidTransform {
    const weights = readers.map((reader) => reader.weight(t));
    const maximum = weights.reduce((a, b) => Math.max(a, b), 0);
    if (maximum === 0) return child(t);
    const total = weights.reduce((sum, w) => sum + w / maximum, 0);
    const rows: number[][] = [];
    let position = { x: 0, y: 0, z: 0 };
    for (const [i, reader] of readers.entries()) {
      const share = weights[i]! / maximum / total;
      if (share === 0) continue;
      const frame = reader.compose(reader.frame(t));
      if (share === 1 && weights.every((w, j) => j === i || w === 0)) return frame;
      position = AutoMovieEngineVector3.add(position, AutoMovieEngineVector3.scale(frame.position, share));
      rows.push(weightedQuaternionRow(frame.rotation, share));
    }
    return { position, rotation: readRotation(rows) };
  }
  function readRotation(rows: number[][]): IAutoMovieQuaternion {
    // The leading right singular vector maximizes Markley's weighted squared dot products.
    const [x, y, z, w] = AutoMovieEngineMath.decomposeSingularMatrix(
      rows,
      budget,
    ).rightColumns[0]!;
    return { x, y, z, w };
  }
  return {
    success: true,
    value: {
      offsets,
      transform,
      sample: (t) =>
        difference(
          transform(t - MOTION_TRAJECTORY_INTEGRATION_STEP),
          transform(t),
          transform(t + MOTION_TRAJECTORY_INTEGRATION_STEP),
        ),
    },
  };
}
