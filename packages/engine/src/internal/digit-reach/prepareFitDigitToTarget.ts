import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieFitDigitDescent,
  IAutoMovieFitDigitToTarget,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieJointRotationFrame,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareResolveHumanoidSurfacePointNormal } from "../humanoid-surfaces/prepareResolveHumanoidSurfacePointNormal";
import type { IClamp } from "../joint-rom/IClamp";
import { ROM_TOLERANCE } from "../joint-rom/ROM_TOLERANCE";
import { prepareConstraintClamp } from "../joint-rom/prepareConstraintClamp";
import { readJointRomConstraint } from "../joint-rom/readJointRomConstraint";
import type { IDigitTaskDescentReading } from "../kinematics/digit-fit/IDigitTaskDescentReading";
import type { IDigitTaskDescentResult } from "../kinematics/digit-fit/IDigitTaskDescentResult";
import { prepareDescendDigitTasks } from "../kinematics/digit-fit/prepareDescendDigitTasks";
import { indexSkeletonTopology } from "../kinematics/forward-kinematics/indexSkeletonTopology";
import { indexResolvedBones } from "../kinematics/indexResolvedBones";
import type { IJacobianVariable } from "../kinematics/jacobian/IJacobianVariable";
import { prepareDirectionJacobian } from "../kinematics/jacobian/prepareDirectionJacobian";
import { preparePointJacobian } from "../kinematics/jacobian/preparePointJacobian";
import { swingTwistRangeOf } from "../kinematics/swing-twist/swingTwistRangeOf";
import { prepareResolvePose } from "../pose-resolution/prepareResolvePose";
import { DEG2RAD } from "../rotation/quaternion";
import { BONE_INDEX } from "../skeleton-bones/BONE_INDEX";
import {
  addScaled,
  dot,
  length as lengthVector3,
  normalize,
  subtract,
} from "../vectors/vector3";
import { DIGIT_AXES } from "./DIGIT_AXES";
import type { IDigitAxisReader } from "./IDigitAxisReader";
import type { IDigitFit } from "./IDigitFit";
import type { IDigitFrame } from "./IDigitFrame";
import type { IDigitLink } from "./IDigitLink";
import type { IDigitVariable } from "./IDigitVariable";
import { prepareDigitAxes } from "./prepareDigitAxes";
import { prepareSoftTarget } from "./prepareSoftTarget";

export function prepareFitDigitToTarget(
  input: IDigitFit,
): (
  posed: IAutoMoviePose,
  target: IAutoMovieVector3,
  normal?: IAutoMovieVector3,
  plane?: boolean,
) => IAutoMovieFitDigitToTarget.IResult {
  if (input.bones.length === 0)
    throw new Error("A digit fit needs the digit's joints");
  if (input.rate !== undefined && input.rate <= 0)
    throw new Error("A digit fit's rate must be positive");
  const { skeleton, rig, rate } = input;
  const effector: IAutoMovieFitDigitToTarget.IInputEffector = {
    bone: input.effector.bone,
    point: { ...input.effector.point },
    normal: { ...input.effector.normal },
  };
  const effectorIndex: number = BONE_INDEX[effector.bone];
  const records: (IAutoMovieBone | undefined)[] = [];
  let separable: boolean = true;
  for (const record of skeleton.bones) {
    const index: number = BONE_INDEX[record.bone];
    if (records[index] === undefined) records[index] = record;
    else separable = false;
  }
  const coupling: number | null =
    input.bones.length < 3 ? null : (input.coupling ?? null);

  // The digit's joints in order, each with its free axes' places among the
  // variables and its effective constraint.
  const variables: IDigitVariable[] = [];
  const claimed: boolean[] = [];
  const links: readonly IDigitLink[] = input.bones.map(
    (bone: AutoMovieHumanoidBone, link: number): IDigitLink => {
      const index: number = BONE_INDEX[bone];
      const found: IAutoMovieBone | undefined = records[index];
      const constraint: IAutoMovieJointConstraint | null =
        readJointRomConstraint(
          bone,
          found?.constraint ?? null,
        );
      separable &&=
        claimed[index] !== true &&
        (constraint?.swingDeg ?? null) === null &&
        (constraint?.swingTwist ?? null) === null &&
        (constraint?.abductionFlexed ?? null) === null &&
        (constraint?.twistFlexed ?? null) === null;
      claimed[index] = true;
      const from: number = variables.length;
      for (const axis of DIGIT_AXES)
        if (constraint === null || constraint[axis] !== null)
          variables.push({
            index,
            link,
            axis,
            range: constraint?.[axis] ?? null,
          });
      return {
        bone,
        index,
        from,
        to: variables.length,
        constraint,
      };
    },
  );
  const length: number = lengthVector3(effector.point);
  const axesOf: readonly IDigitAxisReader[] | undefined = separable
    ? prepareDigitAxes(input, links, variables, records, effectorIndex)
    : undefined;
  const clamps: readonly IClamp[] | undefined =
    axesOf === undefined
      ? links.map(({ bone, constraint }: IDigitLink): IClamp =>
          prepareConstraintClamp(
            bone,
            constraint,
            (): IAutoMovieJointRotationFrame | undefined =>
              (constraint?.swingTwist ?? null) === null
                ? undefined
                : swingTwistRangeOf(bone, skeleton),
          ),
        )
      : undefined;
  const requested: readonly AutoMovieHumanoidBone[] =
    rate === undefined && axesOf === undefined
      ? [effector.bone]
      : [
          ...links.map(
            (link: IDigitLink): AutoMovieHumanoidBone => link.bone,
          ),
          effector.bone,
        ];
  const raw:
    | ((pose: IAutoMoviePose) => IAutoMovieResolvedBone[])
    | undefined =
    rig === undefined
      ? prepareResolvePose(
          skeleton,
          input.jointAxes,
          input.restFrames,
          input.topology ??
            indexSkeletonTopology(skeleton),
          requested,
        )
      : undefined;
  const soften: ReturnType<typeof prepareSoftTarget> | undefined =
    rate === undefined ? undefined : prepareSoftTarget(links, length, rate);
  const pointColumns:
    | ReturnType<typeof preparePointJacobian>
    | undefined =
    axesOf === undefined || axesOf.length === 0
      ? undefined
      : preparePointJacobian({});
  const directionColumns:
    | ReturnType<typeof prepareDirectionJacobian>
    | undefined =
    pointColumns === undefined || length === 0
      ? undefined
      : prepareDirectionJacobian({});
  const couplingScale: number =
    coupling === null ? 0 : length * DEG2RAD;
  const couplingRow: readonly number[] | undefined =
    coupling === null || pointColumns === undefined
      ? undefined
      : variables.map((v: IDigitVariable): number =>
          v.axis !== "flexion"
            ? 0
            : (v.link === 2 ? 1 : v.link === 1 ? -coupling : 0) *
              couplingScale,
        );
  const placeEffector: ReturnType<
    typeof prepareResolveHumanoidSurfacePointNormal
  > =
    prepareResolveHumanoidSurfacePointNormal(effector);

  const varCount: number = variables.length;
  const linkCount: number = links.length;
  const rangeHasBound: Uint8Array = new Uint8Array(varCount);
  const rangeMin: Float64Array = new Float64Array(varCount);
  const rangeMax: Float64Array = new Float64Array(varCount);
  for (let i: number = 0; i < varCount; ++i) {
    const range: IDigitVariable["range"] = variables[i]!.range;
    if (range !== null) {
      rangeHasBound[i] = 1;
      rangeMin[i] = range.min;
      rangeMax[i] = range.max;
    }
  }
  const scratchList: IAutoMovieJointPose[] = links.map(
    (link: IDigitLink): IAutoMovieJointPose => ({
      bone: link.bone,
      flexion: null,
      abduction: null,
      twist: null,
    }),
  );

  // Fill reusable joint records for a separable digit during inner reads.
  function fillScratchJoints(x: readonly number[]): IAutoMovieJointPose[] {
    for (let l: number = 0; l < linkCount; ++l) {
      const link: IDigitLink = links[l]!;
      const joint: IAutoMovieJointPose = scratchList[l]!;
      joint.flexion = null;
      joint.abduction = null;
      joint.twist = null;
      for (let i: number = link.from; i < link.to; ++i)
        joint[variables[i]!.axis] = x[i]!;
    }
    return scratchList;
  }

  // The digit's joints for a vector of variables, projected into the range.
  function joints(x: readonly number[]): IAutoMovieJointPose[] {
    const out: IAutoMovieJointPose[] = new Array<IAutoMovieJointPose>(
      linkCount,
    );
    for (let l: number = 0; l < linkCount; ++l) {
      const link: IDigitLink = links[l]!;
      const joint: IAutoMovieJointPose = {
        bone: link.bone,
        flexion: null,
        abduction: null,
        twist: null,
      };
      for (let i: number = link.from; i < link.to; ++i)
        joint[variables[i]!.axis] = x[i]!;
      out[l] = clamps?.[l]?.(joint) ?? joint;
    }
    return out;
  }

  // The variables' values of the digit's joints, in their own order.
  function values(list: readonly IAutoMovieJointPose[]): number[] {
    const out: number[] = new Array<number>(varCount);
    for (let i: number = 0; i < varCount; ++i) {
      const v: IDigitVariable = variables[i]!;
      out[i] = list[v.link]![v.axis] ?? 0;
    }
    return out;
  }
  function couplingResidual(list: readonly IAutoMovieJointPose[]): number {
    const middle: number = list[1]!.flexion ?? 0;
    const distal: number = list[2]!.flexion ?? 0;
    return (distal - coupling! * middle) * couplingScale;
  }
  function project(x: readonly number[]): number[] {
    if (axesOf === undefined) return values(joints(x));
    const out: number[] = new Array<number>(varCount);
    for (let i: number = 0; i < varCount; ++i) {
      const value: number = x[i]!;
      if (rangeHasBound[i] === 0) out[i] = value;
      else {
        const min: number = rangeMin[i]!;
        const max: number = rangeMax[i]!;
        out[i] = value < min ? min : value > max ? max : value;
      }
    }
    return out;
  }

  // The middle of every range, a second start for a folded digit.
  const middles: readonly number[] = variables.map(
    (v: IDigitVariable): number =>
      v.range === null ? 0 : (v.range.min + v.range.max) / 2,
  );
  const descendFrom: ReturnType<typeof prepareDescendDigitTasks> =
    prepareDescendDigitTasks(varCount, project, ROM_TOLERANCE);

  // The effector's motion for one resolution step of every joint: the
  // nearest the point can be put, so the primary counts as met within it.
  const tolerance: IAutoMovieFitDigitDescent.IProps["tolerance"] = (
    _x: readonly number[],
    J1: readonly (readonly number[])[],
  ): number => {
    let sum: number = 0;
    const rowCount: number = J1.length;
    if (rowCount === 3) {
      const r0: readonly number[] = J1[0]!;
      const r1: readonly number[] = J1[1]!;
      const r2: readonly number[] = J1[2]!;
      for (let i: number = 0; i < varCount; ++i)
        sum += Math.hypot(r0[i]!, r1[i]!, r2[i]!) * ROM_TOLERANCE;
      return sum;
    }
    if (rowCount === 4) {
      const r0: readonly number[] = J1[0]!;
      const r1: readonly number[] = J1[1]!;
      const r2: readonly number[] = J1[2]!;
      const r3: readonly number[] = J1[3]!;
      for (let i: number = 0; i < varCount; ++i)
        sum += Math.hypot(r0[i]!, r1[i]!, r2[i]!, r3[i]!) * ROM_TOLERANCE;
      return sum;
    }
    const col: number[] = new Array<number>(rowCount);
    for (let i: number = 0; i < varCount; ++i) {
      for (let r: number = 0; r < rowCount; ++r) col[r] = J1[r]![i]!;
      sum += Math.hypot(...col) * ROM_TOLERANCE;
    }
    return sum;
  };
  return (
    posed: IAutoMoviePose,
    point: IAutoMovieVector3,
    normal?: IAutoMovieVector3,
    plane?: boolean,
  ): IAutoMovieFitDigitToTarget.IResult => {
    // A rate's first source FK also owns the later probe baseline. Complete
    // candidate edits override every claimed bone by the same last-record law.
    const source:
      | IAutoMovieSkeletonPoseResolution.IOverlayReader
      | undefined =
      rig === undefined || rate === undefined
        ? undefined
        : rig.preparePose(posed, requested);
    const target: IAutoMovieVector3 =
      soften === undefined
        ? point
        : soften(
            source === undefined
              ? indexResolvedBones(raw!(posed))
              : source.resolveMap([]),
          )(point);

    // A full-source baseline needs no second non-digit prefix.
    const first: (IAutoMovieJointPose | undefined)[] = [];
    const others: IAutoMovieJointPose[] = [];
    for (const joint of posed.joints) {
      const index: number = BONE_INDEX[joint.bone];
      if (claimed[index] === true) {
        if (first[index] === undefined) first[index] = joint;
      } else if (source === undefined) others.push(joint);
    }
    const baseline:
      | IAutoMovieSkeletonPoseResolution.IOverlayReader
      | undefined =
      source ?? rig?.preparePose({ ...posed, joints: others }, requested);

    function resolve(
      list: readonly IAutoMovieJointPose[],
    ): IAutoMovieResolvedBones {
      return baseline === undefined
        ? indexResolvedBones(raw!({ ...posed, joints: [...others, ...list] }))
        : baseline.resolveMap(list);
    }
    function place(frames: IAutoMovieResolvedBones): IDigitFrame {
      const resolved: IAutoMovieResolvedBone | undefined =
        frames[effectorIndex];
      if (resolved === undefined)
        throw new Error(`A digit fit cannot resolve ${effector.bone}`);
      return placeEffector(resolved);
    }

    // The primary residual, metres: where the effector is less the target.
    // The facing chord and the coupling arc use the distal lever, in metres.
    const targetNormal: IAutoMovieVector3 | undefined =
      normal === undefined ? undefined : normalize(normal);
    // A face contact (`plane`) asks the plane and the normal first and the
    // place within the plane second; otherwise the point is first and the
    // normal second.
    const face: IAutoMovieVector3 | undefined =
      plane === true ? targetNormal : undefined;
    const normalScale: number =
      targetNormal === undefined ||
      (targetNormal.x === 0 && targetNormal.y === 0 && targetNormal.z === 0)
        ? 0
        : length;
    function normalRows(v: IAutoMovieVector3): number[] {
      return [v.x * normalScale, v.y * normalScale, v.z * normalScale];
    }
    function facingResidual(direction: IAutoMovieVector3): number[] {
      // Drake a09e1934c7ef (BSD-3-Clause), multibody/inverse_kinematics/
      // angle_between_vectors_cost.cc, uses 1 - cos(theta). The squared
      // unit chord gives twice that cost and increases with the principal
      // angle through pi. Its Jacobian is the transported normal's
      // derivative scaled by the lever, with no singular angular factors.
      return normalRows(subtract(direction, targetNormal!));
    }
    function tasks(
      frame: IDigitFrame,
      list: readonly IAutoMovieJointPose[],
    ): IDigitTaskDescentReading {
      const off: IAutoMovieVector3 = subtract(frame.point, target);
      const along: number =
        face === undefined ? 0 : dot(off, face);
      const secondary: number[] = [];
      if (face !== undefined) {
        const within: IAutoMovieVector3 = addScaled(off, face, -along);
        secondary.push(within.x, within.y, within.z);
      } else if (targetNormal !== undefined)
        secondary.push(...facingResidual(frame.normal));
      if (coupling !== null) secondary.push(couplingResidual(list));
      return {
        primary:
          face === undefined
            ? [off.x, off.y, off.z]
            : [along, ...facingResidual(frame.normal)],
        secondary,
      };
    }
    function read(x: readonly number[]): IDigitTaskDescentReading {
      const list: IAutoMovieJointPose[] =
        axesOf !== undefined ? fillScratchJoints(x) : joints(x);
      const frames: IAutoMovieResolvedBones = resolve(list);
      const frame: IDigitFrame = place(frames);
      const reading: IDigitTaskDescentReading = tasks(frame, list);
      if (axesOf !== undefined && pointColumns !== undefined)
        reading.jacobian = (): number[][] =>
          jacobian(axesOf, list, frames, frame);
      return reading;
    }
    function jacobian(
      readAxes: readonly IDigitAxisReader[],
      list: readonly IAutoMovieJointPose[],
      frames: IAutoMovieResolvedBones,
      frame: IDigitFrame,
    ): number[][] {
      const colCount: number = readAxes.length;
      const axes: IJacobianVariable[] = new Array<IJacobianVariable>(colCount);
      for (let i: number = 0; i < colCount; ++i)
        axes[i] = readAxes[i]!(list, frames);
      const points: IAutoMovieVector3[] = pointColumns!(axes, frame.point);
      const directions: IAutoMovieVector3[] | undefined =
        normalScale === 0 ? undefined : directionColumns!(axes, frame.normal);
      const baseRows: number =
        targetNormal === undefined ? 3 : face !== undefined ? 7 : 6;
      const totalRows: number =
        couplingRow !== undefined ? baseRows + 1 : baseRows;
      const rows: number[][] = new Array<number[]>(totalRows);
      for (let r: number = 0; r < baseRows; ++r)
        rows[r] = new Array<number>(colCount);
      if (targetNormal === undefined) {
        const r0: number[] = rows[0]!;
        const r1: number[] = rows[1]!;
        const r2: number[] = rows[2]!;
        for (let i: number = 0; i < colCount; ++i) {
          const column: IAutoMovieVector3 = points[i]!;
          r0[i] = column.x;
          r1[i] = column.y;
          r2[i] = column.z;
        }
      } else if (face !== undefined) {
        const r0: number[] = rows[0]!;
        const r1: number[] = rows[1]!;
        const r2: number[] = rows[2]!;
        const r3: number[] = rows[3]!;
        const r4: number[] = rows[4]!;
        const r5: number[] = rows[5]!;
        const r6: number[] = rows[6]!;
        const fx: number = face.x;
        const fy: number = face.y;
        const fz: number = face.z;
        for (let i: number = 0; i < colCount; ++i) {
          const column: IAutoMovieVector3 = points[i]!;
          const along: number = column.x * fx + column.y * fy + column.z * fz;
          r0[i] = along;
          if (directions === undefined) {
            r1[i] = 0;
            r2[i] = 0;
            r3[i] = 0;
          } else {
            const dir: IAutoMovieVector3 = directions[i]!;
            r1[i] = dir.x * normalScale;
            r2[i] = dir.y * normalScale;
            r3[i] = dir.z * normalScale;
          }
          r4[i] = column.x + fx * -along;
          r5[i] = column.y + fy * -along;
          r6[i] = column.z + fz * -along;
        }
      } else {
        const r0: number[] = rows[0]!;
        const r1: number[] = rows[1]!;
        const r2: number[] = rows[2]!;
        const r3: number[] = rows[3]!;
        const r4: number[] = rows[4]!;
        const r5: number[] = rows[5]!;
        for (let i: number = 0; i < colCount; ++i) {
          const column: IAutoMovieVector3 = points[i]!;
          r0[i] = column.x;
          r1[i] = column.y;
          r2[i] = column.z;
          if (directions === undefined) {
            r3[i] = 0;
            r4[i] = 0;
            r5[i] = 0;
          } else {
            const dir: IAutoMovieVector3 = directions[i]!;
            r3[i] = dir.x * normalScale;
            r4[i] = dir.y * normalScale;
            r5[i] = dir.z * normalScale;
          }
        }
      }
      if (couplingRow !== undefined) rows[baseRows] = couplingRow.slice();
      return rows;
    }
    const seed: number[] = variables.map(
      (v: IDigitVariable): number => first[v.index]?.[v.axis] ?? 0,
    );
    function descend(start: readonly number[]): IDigitTaskDescentResult {
      return descendFrom({
        start,
        read,
        tolerance,
        secondaryAfterPrimary: face !== undefined,
      });
    }

    // Continuation starts from the posed angles and preserves their basin
    // while it serves the goal. The middle of the ranges gives the solver
    // a second start when the first basin misses its primary task.
    const continued: IDigitTaskDescentResult = descend(seed);
    const continuedReach: number = Math.hypot(...continued.primary);
    const primaryTolerance: number = tolerance(
      continued.values,
      continued.primaryJacobian,
    );
    let x: number[] = continued.values;
    let reach: number = continuedReach;
    if (continuedReach > primaryTolerance) {
      const restarted: IDigitTaskDescentResult = descend(middles);
      const restartedReach: number = Math.hypot(...restarted.primary);
      if (restartedReach < reach) {
        x = restarted.values;
        reach = restartedReach;
      }
    }

    let fitted: IAutoMovieJointPose[] = joints(x);
    let shown: IDigitFrame = place(resolve(fitted));
    if (
      variables.length !== 0 &&
      normalScale !== 0 &&
      (face === undefined
        ? reach <= primaryTolerance
        : reach > primaryTolerance) &&
      dot(shown.normal, targetNormal!) < 0
    ) {
      let secondary: number = Math.hypot(...tasks(shown, fitted).secondary);
      function consider(candidate: number[]): void {
        const list: IAutoMovieJointPose[] = joints(candidate);
        const frame: IDigitFrame = place(resolve(list));
        const reading: IDigitTaskDescentReading = tasks(frame, list);
        const primary: number = Math.hypot(...reading.primary);
        const other: number = Math.hypot(...reading.secondary);
        const improves: boolean =
          face !== undefined && reach > primaryTolerance
            ? primary < reach
            : primary <= primaryTolerance && other < secondary;
        if (!improves) return;
        x = candidate;
        fitted = list;
        shown = frame;
        reach = primary;
        secondary = other;
      }

      if (face === undefined && continuedReach <= primaryTolerance) {
        const middle: number[] = project(middles);
        if (
          middle.some((value: number, i: number): boolean => value !== x[i])
        )
          consider(descend(middles).values);
      }
      if (dot(shown.normal, targetNormal!) < 0) {
        // At an antipode the chord is maximal but its gradient is zero,
        // and the range middle can share that same stationary point. Poll
        // the signed coordinate directions of Kolda, Lewis and Torczon
        // (2003, sections 1.1 and 8.1, doi:10.1137/S003614450242889).
        // For a hinge that moves the normal, the squared chord varies as
        // a constant plus a multiple of cosine from antipodal alignment.
        // A quarter turn reaches its steepest slope. Projection allows a
        // shorter feasible step at a joint bound.
        const start: readonly number[] = x;
        for (let i: number = 0; i < start.length; ++i)
          for (const turn of [-90, 90]) {
            const probe: number[] = [...start];
            probe[i] = probe[i]! + turn;
            const feasible: number[] = project(probe);
            if (
              feasible.some(
                (value: number, j: number): boolean => value !== start[j],
              )
            )
              consider(feasible);
          }
        if (x !== start) consider(descend(x).values);
      }
    }
    const left: IAutoMovieVector3 = subtract(shown.point, point);
    return {
      joints: fitted,
      point: shown.point,
      normal: shown.normal,
      residual:
        face === undefined
          ? lengthVector3(left)
          : Math.abs(dot(left, face)),
    };
  };
}
