import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieAxisFrame,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieJointRotationDomain,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
} from "@automovie/interface";

import { AutoMovieEngineKinematicsJointRotation } from "../../kinematics/AutoMovieEngineKinematicsJointRotation";
import type { AutoMovieEngineMotionJointProjection } from "../../motion/AutoMovieEngineMotionJointProjection";
import type { AutoMovieEngineMotionJointProjectionPairReader } from "../../motion/AutoMovieEngineMotionJointProjectionPairReader";
import type { AutoMovieEngineMotionWristChord } from "../../motion/AutoMovieEngineMotionWristChord";
import { prepareCardinalWristChord } from "../distal-twist/prepareCardinalWristChord";
import type { IJointClamp } from "../joint-projection/IJointClamp";
import type { IJointProjectionClamp } from "../joint-projection/IJointProjectionClamp";
import type { IJointProjectionEvaluation } from "../joint-projection/IJointProjectionEvaluation";
import type { IJointProjectionScorer } from "../joint-projection/IJointProjectionScorer";
import type { IJointRotationCoefficientReader } from "../joint-projection/IJointRotationCoefficientReader";
import { prepareClampKeepsJointReading } from "../joint-projection/prepareClampKeepsJointReading";
import { prepareJointProjectionClamp } from "../joint-projection/prepareJointProjectionClamp";
import { prepareJointProjectionScores } from "../joint-projection/prepareJointProjectionScores";
import { prepareJointRotationCoefficientDots } from "../joint-projection/prepareJointRotationCoefficientDots";
import { preparePairJointProjection } from "../joint-projection/preparePairJointProjection";
import { prepareReadJointProjectionClamp } from "../joint-projection/prepareReadJointProjectionClamp";
import { prepareSolveJointByCoordinateSweep } from "../joint-projection/prepareSolveJointByCoordinateSweep";
import type { IClamp } from "../joint-rom/IClamp";
import type { IOwnedJointClamp } from "../joint-rom/IOwnedJointClamp";
import { borrowClampJoint } from "../joint-rom/borrowClampJoint";
import { clampJointToSkeletonOwnsConstraint } from "../joint-rom/clampJointToSkeletonOwnsConstraint";
import { prepareFlexedCeiling } from "../joint-rom/prepareFlexedCeiling";
import { prepareToRigAngle } from "../joint-rom/prepareToRigAngle";
import { prepareAdmitPreparedJointInto } from "../kinematics/forward-kinematics/prepareAdmitPreparedJointInto";
import { ORDINARY_QUATERNION_SQUARED_MAX } from "../rotation/ORDINARY_QUATERNION_SQUARED_MAX";
import { ORDINARY_QUATERNION_SQUARED_MIN } from "../rotation/ORDINARY_QUATERNION_SQUARED_MIN";
import {
  prepareBilinearAngleBoxCandidates,
  type IPreparedBilinearAngleBoxCandidates,
} from "../rotation/bilinearAngleBoxCandidates/index";
import { quaternionNormalizationDivisor } from "../rotation/quaternionNormalizationDivisor";
import type { ICoordinate } from "./ICoordinate";

function axisSlot(axis: AutoMovieClinicalAxis): 0 | 1 | 2 {
  return axis === "flexion" ? 0 : axis === "abduction" ? 1 : 2;
}

const MODULE_COMPOSE_SCRATCH: Float64Array = new Float64Array(4);
const MODULE_LOCAL_SCRATCH: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const MODULE_DOT_SCRATCH: Float64Array = new Float64Array(4);

/**
 * Prepare projection into a joint's clinical rotation domain.
 */
export function jointProjectionPrepare(
  props: AutoMovieEngineMotionJointProjection.IProps,
): IAutoMoviePrepareJointRotationProjection.IProjector {
  const constraint: IAutoMovieJointRotationDomain["constraint"] =
    props.domain.constraint;
  const boneName: AutoMovieHumanoidBone = props.domain.bone;
  // The joint's three coordinates, each with its range, its reading in a pose
  // and its rig angle.
  const coordinates: readonly ICoordinate[] = [
    {
      axis: "flexion",
      range: constraint?.flexion ?? null,
      read: (joint: IAutoMovieJointPose): number | null => joint.flexion,
      toRig: prepareToRigAngle(props.frame?.flexion),
    },
    {
      axis: "abduction",
      range: constraint?.abduction ?? null,
      read: (joint: IAutoMovieJointPose): number | null => joint.abduction,
      toRig: prepareToRigAngle(props.frame?.abduction),
    },
    {
      axis: "twist",
      range: constraint?.twist ?? null,
      read: (joint: IAutoMovieJointPose): number | null => joint.twist,
      toRig: prepareToRigAngle(props.frame?.twist),
    },
  ];
  const immobile: AutoMovieClinicalAxis[] = coordinates
    .filter((each: ICoordinate): boolean => each.range === null)
    .map((each: ICoordinate): AutoMovieClinicalAxis => each.axis);
  const fixed: IAutoMovieJointPose = {
    bone: boneName,
    flexion: constraint?.flexion?.min ?? 0,
    abduction: constraint?.abduction?.min ?? 0,
    twist: constraint?.twist?.min ?? 0,
  };
  const moving: ICoordinate[] = coordinates.filter(
    ({ range }: ICoordinate): boolean =>
      range !== null && range.max > range.min,
  );
  const mobile: AutoMovieClinicalAxis[] = moving.map(
    (each: ICoordinate): AutoMovieClinicalAxis => each.axis,
  );
  const box: boolean =
    constraint !== null &&
    (constraint.swingTwist === undefined || constraint.swingTwist === null) &&
    (constraint.swingDeg === undefined || constraint.swingDeg === null) &&
    coordinates.every(
      ({ range }: ICoordinate): boolean =>
        range === null || range.min <= range.max,
    ) &&
    mobile.length <= 2;
  const ranges: IAutoMovieAngleRange[] = box
    ? moving.map(({ range, toRig }: ICoordinate): IAutoMovieAngleRange => {
        const a: number = toRig(range!.min)!;
        const b: number = toRig(range!.max)!;
        return { min: Math.min(a, b), max: Math.max(a, b) };
      })
    : [];
  const order: readonly AutoMovieClinicalAxis[] =
    props.basis.rotationOrder === "flexion-abduction-twist"
      ? ["flexion", "abduction", "twist"]
      : props.basis.twistPlacement === "distal"
        ? ["abduction", "flexion", "twist"]
        : ["twist", "abduction", "flexion"];

  const coefficientDots: IJointRotationCoefficientReader | null =
    box && mobile.length > 0
      ? prepareJointRotationCoefficientDots({
          basis: props.basis,
          frame: props.frame,
          immobile,
          mobile,
          fixed,
          order,
        })
      : null;
  const candidateBox: IPreparedBilinearAngleBoxCandidates | null =
    box && mobile.length > 0
      ? prepareBilinearAngleBoxCandidates([
          ranges[0]!,
          ranges[1] ?? { min: 0, max: 0 },
        ])
      : null;

  // One composer and one inverse reader serve every query.
  const composeInto: (
    rows: Float64Array,
    at: number,
    flexion: number | null,
    abduction: number | null,
    twist: number | null,
  ) => void = prepareAdmitPreparedJointInto({
    axes: props.basis,
    basis: props.basis,
    frame: props.frame,
  });
  const compose: AutoMovieEngineKinematicsJointRotation.IComposer = (
    joint: Pick<IAutoMovieJointPose, AutoMovieClinicalAxis>,
  ): IAutoMovieQuaternion => {
    composeInto(
      MODULE_COMPOSE_SCRATCH,
      0,
      joint.flexion,
      joint.abduction,
      joint.twist,
    );
    return {
      x: MODULE_COMPOSE_SCRATCH[0]!,
      y: MODULE_COMPOSE_SCRATCH[1]!,
      z: MODULE_COMPOSE_SCRATCH[2]!,
      w: MODULE_COMPOSE_SCRATCH[3]!,
    };
  };
  const readJointRotation: (
    q: IAutoMovieQuaternion,
  ) => IAutoMovieResolvedJointAngles =
    AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
      props.basis,
      props.frame,
    );
  const scoreBox: IJointProjectionScorer | null =
    box && mobile.length > 0
      ? prepareJointProjectionScores(
          mobile,
          compose,
          props.frame,
          composeInto,
          props.basis,
        )
      : null;
  const chord: AutoMovieEngineMotionWristChord | undefined =
    box &&
    constraint !== null &&
    constraint.twist === null &&
    mobile.length === 2 &&
    mobile[0] === "flexion" &&
    mobile[1] === "abduction" &&
    (props.frame?.twist?.neutral ?? 0) === 0 &&
    clampJointToSkeletonOwnsConstraint(props.clamp, constraint)
      ? prepareCardinalWristChord(props.basis, ranges[0]!, ranges[1]!)
      : undefined;

  const first: ICoordinate | undefined = moving[0];
  const second: ICoordinate | undefined = moving[1];
  const readClamp: (raw: IAutoMovieJointPose) => IJointProjectionClamp =
    prepareJointProjectionClamp(props);
  const pair: (
    joint: IAutoMovieJointPose,
    requested: boolean,
    quaternion?: IAutoMovieQuaternion,
  ) => IJointProjectionEvaluation = preparePairJointProjection(compose);
  const keeps: (
    shown: IAutoMovieJointPose,
    raw: IAutoMovieJointPose,
  ) => boolean = prepareClampKeepsJointReading(props.frame);
  const sweep: ReturnType<typeof prepareSolveJointByCoordinateSweep> | null =
    box && first === undefined
      ? null
      : prepareSolveJointByCoordinateSweep({
          frame: props.frame,
          compose,
          composeInto,
        });

  // Precomputed inline clinical zeros & rig conversions for the native box fast path.
  const fFrame: IAutoMovieAxisFrame | undefined = props.frame?.flexion;
  const aFrame: IAutoMovieAxisFrame | undefined = props.frame?.abduction;
  const tFrame: IAutoMovieAxisFrame | undefined = props.frame?.twist;
  const zeroF: number =
    fFrame !== undefined ? fFrame.sign * 0 + fFrame.neutral : 0;
  const zeroA: number =
    aFrame !== undefined ? aFrame.sign * 0 + aFrame.neutral : 0;
  const zeroT: number =
    tFrame !== undefined ? tFrame.sign * 0 + tFrame.neutral : 0;

  const canFastBox: boolean =
    first !== undefined &&
    coefficientDots !== null &&
    candidateBox !== null &&
    scoreBox !== null;
  const firstSlot: 0 | 1 | 2 =
    first !== undefined ? axisSlot(first.axis) : 0;
  const firstAxisFrame: IAutoMovieAxisFrame | undefined =
    firstSlot === 0 ? fFrame : firstSlot === 1 ? aFrame : tFrame;
  const firstHasFrame: boolean = firstAxisFrame !== undefined;
  const firstNeutral: number = firstHasFrame ? firstAxisFrame!.neutral : 0;
  const firstSign: number = firstHasFrame ? firstAxisFrame!.sign : 1;

  const hasSecond: boolean = second !== undefined;
  const secondSlot: 0 | 1 | 2 =
    second !== undefined ? axisSlot(second.axis) : 0;
  const secondAxisFrame: IAutoMovieAxisFrame | undefined = !hasSecond
    ? undefined
    : secondSlot === 0
      ? fFrame
      : secondSlot === 1
        ? aFrame
        : tFrame;
  const secondHasFrame: boolean = secondAxisFrame !== undefined;
  const secondNeutral: number = secondHasFrame ? secondAxisFrame!.neutral : 0;
  const secondSign: number = secondHasFrame ? secondAxisFrame!.sign : 1;

  // Cached unpacked native box clamp metadata keyed by liveClamp identity.
  let cachedClamp: IJointClamp | undefined;
  let cachedNative: boolean = false;
  let cachedAdmit: IJointProjectionClamp["admit"] | undefined;
  let cachedIsPlainBox: boolean = false;
  let cachedIsNull: boolean = false;
  let cachedFNull: boolean = true;
  let cachedFMin: number = 0;
  let cachedFMax: number = 0;
  let cachedANull: boolean = true;
  let cachedAMin: number = 0;
  let cachedAMax: number = 0;
  let cachedACeiling: ((flexion: number | null) => number) | null = null;
  let cachedTNull: boolean = true;
  let cachedTMin: number = 0;
  let cachedTMax: number = 0;
  let cachedTCeiling: ((flexion: number | null) => number) | null = null;

  function refreshClampCache(liveClamp: IJointClamp): void {
    cachedClamp = liveClamp;
    const owned: IOwnedJointClamp | undefined = (liveClamp as IClamp).owned;
    const isOwned: boolean =
      owned !== undefined && owned.producer === liveClamp;
    cachedNative = isOwned;
    cachedAdmit = undefined;
    if (!isOwned) {
      cachedIsPlainBox = false;
      cachedIsNull = false;
      return;
    }
    const c: IAutoMovieJointConstraint | null | undefined = owned!.constraint;
    if (c === null) {
      cachedIsPlainBox = true;
      cachedIsNull = true;
      return;
    }
    if (
      c !== undefined &&
      (c.swingTwist === undefined || c.swingTwist === null) &&
      (c.swingDeg === undefined || c.swingDeg === null)
    ) {
      cachedIsPlainBox = true;
      cachedIsNull = false;
      const fAllowed: IAutoMovieAngleRange | null = c.flexion;
      cachedFNull = fAllowed === null;
      cachedFMin = fAllowed !== null ? fAllowed.min : 0;
      cachedFMax = fAllowed !== null ? fAllowed.max : 0;

      const aAllowed: IAutoMovieAngleRange | null = c.abduction;
      cachedANull = aAllowed === null;
      cachedAMin = aAllowed !== null ? aAllowed.min : 0;
      cachedAMax = aAllowed !== null ? aAllowed.max : 0;

      // A hip's abduction and external-rotation ceilings rise with its flexion.
      cachedACeiling = prepareFlexedCeiling(c, "abduction");

      const tAllowed: IAutoMovieAngleRange | null = c.twist;
      cachedTNull = tAllowed === null;
      cachedTMin = tAllowed !== null ? tAllowed.min : 0;
      cachedTMax = tAllowed !== null ? tAllowed.max : 0;
      cachedTCeiling = prepareFlexedCeiling(c, "twist");
      return;
    }
    cachedIsPlainBox = false;
    cachedIsNull = false;
  }

  function getCachedAdmit(
    initial: IJointClamp,
    nativeInitial: boolean,
  ): IJointProjectionClamp["admit"] {
    if (cachedAdmit === undefined) {
      cachedAdmit = prepareReadJointProjectionClamp({
        props,
        initial,
        nativeInitial,
      });
    }
    return cachedAdmit;
  }

  /**
   * Every target owns its references, candidates and completed compositions.
   */
  function prepareEvaluate(
    requested: boolean,
  ): (rotation: IAutoMovieQuaternion) => IJointProjectionEvaluation {
    return (rotation: IAutoMovieQuaternion): IJointProjectionEvaluation => {
      const rx: number = rotation.x;
      const ry: number = rotation.y;
      const rz: number = rotation.z;
      const rw: number = rotation.w;
      let vx: number = rx;
      let vy: number = ry;
      let vz: number = rz;
      let vw: number = rw;
      let squared: number = rx * rx + ry * ry + rz * rz + rw * rw;
      if (
        squared < ORDINARY_QUATERNION_SQUARED_MIN ||
        squared > ORDINARY_QUATERNION_SQUARED_MAX
      ) {
        const divisor: number = quaternionNormalizationDivisor(rx, ry, rz, rw);
        if (divisor !== 1) {
          vx = rx / divisor;
          vy = ry / divisor;
          vz = rz / divisor;
          vw = rw / divisor;
          squared = vx * vx + vy * vy + vz * vz + vw * vw;
        }
      }
      const len: number = Math.sqrt(squared);
      let lx: number;
      let ly: number;
      let lz: number;
      let lw: number;
      if (len === 0) {
        lx = 0;
        ly = 0;
        lz = 0;
        lw = 1;
      } else {
        const inv: number = 1 / len;
        lx = vx * inv;
        ly = vy * inv;
        lz = vz * inv;
        lw = vw * inv;
      }

      MODULE_LOCAL_SCRATCH.x = lx;
      MODULE_LOCAL_SCRATCH.y = ly;
      MODULE_LOCAL_SCRATCH.z = lz;
      MODULE_LOCAL_SCRATCH.w = lw;
      const decomposed: IAutoMovieResolvedJointAngles =
        readJointRotation(MODULE_LOCAL_SCRATCH);
      const rawF: number | null = decomposed.flexion;
      const rawA: number | null = decomposed.abduction;
      const rawT: number | null = decomposed.twist;

      if (!canFastBox) {
        const local: IAutoMovieQuaternion = { x: lx, y: ly, z: lz, w: lw };
        const raw: IAutoMovieJointPose = {
          bone: boneName,
          flexion: rawF,
          abduction: rawA,
          twist: rawT,
        };
        const clamp: IJointProjectionClamp = readClamp(raw);
        return sweep === null
          ? pair(clamp.reference, requested)
          : sweep({ local, raw, clamp, requested });
      }

      const liveClamp: IJointClamp = props.clamp;
      if (liveClamp !== cachedClamp) refreshClampCache(liveClamp);

      if (cachedIsPlainBox) {
        let refF: number | null = rawF;
        let refA: number | null = rawA;
        let refT: number | null = rawT;
        if (!cachedIsNull) {
          if (refF !== null)
            refF = cachedFNull
              ? 0
              : refF < cachedFMin
                ? cachedFMin
                : refF > cachedFMax
                  ? cachedFMax
                  : refF;
          if (refA !== null) {
            if (cachedANull) refA = 0;
            else {
              const maxA: number =
                cachedACeiling === null ? cachedAMax : cachedACeiling(refF);
              refA = refA < cachedAMin ? cachedAMin : refA > maxA ? maxA : refA;
            }
          }
          if (refT !== null) {
            if (cachedTNull) refT = 0;
            else {
              const maxT: number =
                cachedTCeiling === null ? cachedTMax : cachedTCeiling(refF);
              refT = refT < cachedTMin ? cachedTMin : refT > maxT ? maxT : refT;
            }
          }
        }

        // A reading its clamp leaves as it is lies inside the box already: it
        // composes the asked rotation itself, no admitted articulation is
        // nearer than none away, and it is the reference every tie keeps.
        if (
          Math.abs((refF ?? zeroF) - (rawF ?? zeroF)) <= 1e-9 &&
          Math.abs((refA ?? zeroA) - (rawA ?? zeroA)) <= 1e-9 &&
          Math.abs((refT ?? zeroT) - (rawT ?? zeroT)) <= 1e-9
        ) {
          const joint: IAutoMovieJointPose = {
            bone: boneName,
            flexion: refF,
            abduction: refA,
            twist: refT,
          };
          if (!requested) return joint;
          composeInto(MODULE_COMPOSE_SCRATCH, 0, refF, refA, refT);
          return {
            joint,
            quaternion: {
              x: MODULE_COMPOSE_SCRATCH[0]!,
              y: MODULE_COMPOSE_SCRATCH[1]!,
              z: MODULE_COMPOSE_SCRATCH[2]!,
              w: MODULE_COMPOSE_SCRATCH[3]!,
            },
          };
        }

        coefficientDots!.fillMatrix(
          refF,
          refA,
          refT,
          lx,
          ly,
          lz,
          lw,
          MODULE_DOT_SCRATCH,
        );
        const r0Raw: number | null =
          firstSlot === 0 ? refF : firstSlot === 1 ? refA : refT;
        const refRig0: number =
          r0Raw === null
            ? 0
            : firstHasFrame
              ? (r0Raw - firstNeutral) / firstSign
              : r0Raw;
        let refRig1: number = 0;
        if (hasSecond) {
          const r1Raw: number | null =
            secondSlot === 0 ? refF : secondSlot === 1 ? refA : refT;
          refRig1 =
            r1Raw === null
              ? 0
              : secondHasFrame
                ? (r1Raw - secondNeutral) / secondSign
                : r1Raw;
        }
        const pairs: number[] | null = candidateBox!.fromScalarsFlat(
          MODULE_DOT_SCRATCH[0]!,
          MODULE_DOT_SCRATCH[1]!,
          MODULE_DOT_SCRATCH[2]!,
          MODULE_DOT_SCRATCH[3]!,
          refRig0,
          refRig1,
        );
        if (pairs !== null) {
          return scoreBox!.scoreScalar!(
            lx,
            ly,
            lz,
            lw,
            boneName,
            refF,
            refA,
            refT,
            pairs,
            props,
            liveClamp,
            requested,
          );
        }
        const local: IAutoMovieQuaternion = { x: lx, y: ly, z: lz, w: lw };
        const raw: IAutoMovieJointPose = {
          bone: boneName,
          flexion: rawF,
          abduction: rawA,
          twist: rawT,
        };
        const reference: IAutoMovieJointPose = {
          bone: boneName,
          flexion: refF,
          abduction: refA,
          twist: refT,
        };
        const admit: IJointProjectionClamp["admit"] = getCachedAdmit(
          liveClamp,
          true,
        );
        const clamp: IJointProjectionClamp = {
          props,
          initial: liveClamp,
          nativeInitial: true,
          admit,
          reference,
        };
        return sweep!({ local, raw, clamp, requested });
      }

      // Foreign or coupled clamp path: admit using already-read liveClamp.
      const local: IAutoMovieQuaternion = { x: lx, y: ly, z: lz, w: lw };
      const raw: IAutoMovieJointPose = {
        bone: boneName,
        flexion: rawF,
        abduction: rawA,
        twist: rawT,
      };
      const admit: IJointProjectionClamp["admit"] = getCachedAdmit(
        liveClamp,
        cachedNative,
      );
      const reference: IAutoMovieJointPose = admit(liveClamp, raw);
      const clamp: IJointProjectionClamp = {
        props,
        initial: liveClamp,
        nativeInitial: cachedNative,
        admit,
        reference,
      };
      if (keeps(reference, raw)) return pair(reference, requested);
      coefficientDots!.fillMatrix(
        reference.flexion,
        reference.abduction,
        reference.twist,
        lx,
        ly,
        lz,
        lw,
        MODULE_DOT_SCRATCH,
      );
      const r0Raw: number | null =
        firstSlot === 0
          ? reference.flexion
          : firstSlot === 1
            ? reference.abduction
            : reference.twist;
      const refRig0: number =
        r0Raw === null
          ? 0
          : firstHasFrame
            ? (r0Raw - firstNeutral) / firstSign
            : r0Raw;
      let refRig1: number = 0;
      if (hasSecond) {
        const r1Raw: number | null =
          secondSlot === 0
            ? reference.flexion
            : secondSlot === 1
              ? reference.abduction
              : reference.twist;
        refRig1 =
          r1Raw === null
            ? 0
            : secondHasFrame
              ? (r1Raw - secondNeutral) / secondSign
              : r1Raw;
      }
      const pairs: number[] | null = candidateBox!.fromScalarsFlat(
        MODULE_DOT_SCRATCH[0]!,
        MODULE_DOT_SCRATCH[1]!,
        MODULE_DOT_SCRATCH[2]!,
        MODULE_DOT_SCRATCH[3]!,
        refRig0,
        refRig1,
      );
      if (pairs === null) return sweep!({ local, raw, clamp, requested });
      return scoreBox!(local, reference, pairs, clamp, requested);
    };
  }

  /**
   * The paired projection, carrying its independently admitted bound.
   */
  const withQuaternion: AutoMovieEngineMotionJointProjectionPairReader &
    AutoMovieEngineMotionJointProjection.IChorded = Object.assign(
    prepareEvaluate(true) as (
      rotation: IAutoMovieQuaternion,
    ) => IAutoMoviePrepareJointRotationProjection.IProjection,
    { chord },
  );
  const swivelCandidates: NonNullable<
    IAutoMoviePrepareJointRotationProjection.IProjector["swivelCandidates"]
  > =
    box && mobile.length === 2
      ? (
          cosine: IAutoMovieQuaternion,
          sine: IAutoMovieQuaternion,
        ): IAutoMoviePrepareJointRotationProjection.ISwivelCandidates =>
          borrowClampJoint(props.clamp) === undefined
            ? null
            : coefficientDots!.swivels(fixed, cosine, sine)
      : (): null => null;
  return Object.assign(
    prepareEvaluate(false) as (
      rotation: IAutoMovieQuaternion,
    ) => IAutoMovieJointPose,
    { withQuaternion, swivelCandidates },
  );
}
