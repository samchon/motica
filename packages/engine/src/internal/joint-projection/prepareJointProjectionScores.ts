import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieAxisFrame,
  IAutoMovieJointAxes,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieQuaternion,
  IAutoMovieRestFrame,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionJointProjection } from "../../motion/AutoMovieEngineMotionJointProjection";
import type { IClamp } from "../joint-rom/IClamp";
import type { IOwnedJointClamp } from "../joint-rom/IOwnedJointClamp";
import { borrowClampJoint } from "../joint-rom/borrowClampJoint";
import { prepareFlexedCeiling } from "../joint-rom/prepareFlexedCeiling";
import type { IJointComposer } from "../kinematics/joint-rotation/IJointComposer";
import { ORDINARY_QUATERNION_SQUARED_MAX } from "../rotation/ORDINARY_QUATERNION_SQUARED_MAX";
import { ORDINARY_QUATERNION_SQUARED_MIN } from "../rotation/ORDINARY_QUATERNION_SQUARED_MIN";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import { quaternionNormalizationDivisor } from "../rotation/quaternionNormalizationDivisor";
import { GAMMA } from "./GAMMA";
import type { IJointClamp } from "./IJointClamp";
import type { IJointProjectionClamp } from "./IJointProjectionClamp";
import type { IJointProjectionEvaluation } from "./IJointProjectionEvaluation";
import type { IJointProjectionScorer } from "./IJointProjectionScorer";

interface IScoreScratch {
  capacity: number;
  f: Float64Array;
  a: Float64Array;
  t: Float64Array;
  nullMask: Uint8Array;
  qx: Float64Array;
  qy: Float64Array;
  qz: Float64Array;
  qw: Float64Array;
  value: Float64Array;
  error: Float64Array;
  distance: Float64Array;
  qBuf: Float64Array;
  bones: AutoMovieHumanoidBone[] | undefined;
  joints: (IAutoMovieJointPose | undefined)[] | undefined;
}

function createScratch(capacity: number): IScoreScratch {
  return {
    capacity,
    f: new Float64Array(capacity),
    a: new Float64Array(capacity),
    t: new Float64Array(capacity),
    nullMask: new Uint8Array(capacity),
    qx: new Float64Array(capacity),
    qy: new Float64Array(capacity),
    qz: new Float64Array(capacity),
    qw: new Float64Array(capacity),
    value: new Float64Array(capacity),
    error: new Float64Array(capacity),
    distance: new Float64Array(capacity),
    qBuf: new Float64Array(4),
    bones: undefined,
    joints: undefined,
  };
}

let sharedScratch: IScoreScratch = createScratch(32);
let sharedBusy: boolean = false;

const ONE_MINUS_GAMMA: number = 1 - GAMMA;
const ERROR_FLOOR: number = 4 * Number.MIN_VALUE;

/**
 * Rank the analytic box projector's admitted candidates under the
 * normalized-dot, summation-error and nearest-reference tie policy. The query
 * supplies the completed finite candidate pairs, its reference and clamp and
 * the local target.
 *
 * Selected joints and requested raw quaternion copies stay independent. A
 * candidate admitted again is skipped before it is composed and scored.
 */
export function prepareJointProjectionScores(
  mobile: readonly AutoMovieClinicalAxis[],
  compose: IJointComposer,
  frame: IAutoMovieRestFrame | undefined,
  composeInto?: (
    rows: Float64Array,
    at: number,
    flexion: number | null,
    abduction: number | null,
    twist: number | null,
  ) => void,
  basis?: IAutoMovieJointAxes,
): IJointProjectionScorer {
  const slot0: 0 | 1 | 2 = axisSlot(mobile[0]!);
  const frame0: IAutoMovieAxisFrame | undefined =
    slot0 === 0
      ? frame?.flexion
      : slot0 === 1
        ? frame?.abduction
        : frame?.twist;
  const hasFrame0: boolean = frame0 !== undefined;
  const sign0: number = hasFrame0 ? frame0!.sign : 1;
  const neutral0: number = hasFrame0 ? frame0!.neutral : 0;
  const zero0: number = hasFrame0 ? sign0 * 0 + neutral0 : 0;

  const hasSecond: boolean = mobile.length > 1;
  const slot1: 0 | 1 | 2 = hasSecond ? axisSlot(mobile[1]!) : 0;
  const frame1: IAutoMovieAxisFrame | undefined = !hasSecond
    ? undefined
    : slot1 === 0
      ? frame?.flexion
      : slot1 === 1
        ? frame?.abduction
        : frame?.twist;
  const hasFrame1: boolean = frame1 !== undefined;
  const sign1: number = hasFrame1 ? frame1!.sign : 1;
  const neutral1: number = hasFrame1 ? frame1!.neutral : 0;
  const zero1: number = hasSecond ? (hasFrame1 ? sign1 * 0 + neutral1 : 0) : 0;

  // Precomputed inline axis-angle composer state (when basis is supplied).
  const hasBasis: boolean = basis !== undefined;
  const fFrame: IAutoMovieAxisFrame | undefined = frame?.flexion;
  const aFrame: IAutoMovieAxisFrame | undefined = frame?.abduction;
  const tFrame: IAutoMovieAxisFrame | undefined = frame?.twist;
  const hasFFrame: boolean = fFrame !== undefined;
  const fNeutral: number = hasFFrame ? fFrame!.neutral : 0;
  const fSign: number = hasFFrame ? fFrame!.sign : 1;
  const hasAFrame: boolean = aFrame !== undefined;
  const aNeutral: number = hasAFrame ? aFrame!.neutral : 0;
  const aSign: number = hasAFrame ? aFrame!.sign : 1;
  const hasTFrame: boolean = tFrame !== undefined;
  const tNeutral: number = hasTFrame ? tFrame!.neutral : 0;
  const tSign: number = hasTFrame ? tFrame!.sign : 1;

  let order: 0 | 1 | 2 = 0;
  let d1x: number = 0;
  let d1y: number = 0;
  let d1z: number = 0;
  let len1: number = 0;
  let a1: boolean = false;
  let unit1: boolean = false;
  let z1x: number = 0;
  let z1y: number = 0;
  let z1z: number = 0;
  let d2x: number = 0;
  let d2y: number = 0;
  let d2z: number = 0;
  let len2: number = 0;
  let a2: boolean = false;
  let unit2: boolean = false;
  let z2x: number = 0;
  let z2y: number = 0;
  let z2z: number = 0;
  let d3x: number = 0;
  let d3y: number = 0;
  let d3z: number = 0;
  let len3: number = 0;
  let a3: boolean = false;
  let unit3: boolean = false;
  let z3x: number = 0;
  let z3y: number = 0;
  let z3z: number = 0;
  let z23x: number = 0;
  let z23y: number = 0;
  let z23z: number = 0;
  let z23w: number = 1;
  let z123x: number = 0;
  let z123y: number = 0;
  let z123z: number = 0;
  let z123w: number = 1;
  let cleanZero1: boolean = true;
  let cleanZero2: boolean = true;
  let cleanZero3: boolean = true;
  let cleanZero23: boolean = true;

  if (basis !== undefined) {
    order =
      basis.rotationOrder === "flexion-abduction-twist"
        ? 0
        : basis.twistPlacement === "distal"
          ? 1
          : 2;
    const axis1: IAutoMovieVector3 =
      order === 0 ? basis.flexion : order === 1 ? basis.abduction : basis.twist;
    const axis2: IAutoMovieVector3 =
      order === 1 ? basis.flexion : basis.abduction;
    const axis3: IAutoMovieVector3 = order === 2 ? basis.flexion : basis.twist;

    const div1: number = quaternionNormalizationDivisor(
      axis1.x,
      axis1.y,
      axis1.z,
    );
    d1x = axis1.x / div1;
    d1y = axis1.y / div1;
    d1z = axis1.z / div1;
    len1 = Math.sqrt(d1x * d1x + d1y * d1y + d1z * d1z);
    a1 = len1 !== 0;
    unit1 = len1 === 1;
    z1x = a1 ? d1x * 0 : 0;
    z1y = a1 ? d1y * 0 : 0;
    z1z = a1 ? d1z * 0 : 0;

    const div2: number = quaternionNormalizationDivisor(
      axis2.x,
      axis2.y,
      axis2.z,
    );
    d2x = axis2.x / div2;
    d2y = axis2.y / div2;
    d2z = axis2.z / div2;
    len2 = Math.sqrt(d2x * d2x + d2y * d2y + d2z * d2z);
    a2 = len2 !== 0;
    unit2 = len2 === 1;
    z2x = a2 ? d2x * 0 : 0;
    z2y = a2 ? d2y * 0 : 0;
    z2z = a2 ? d2z * 0 : 0;

    const div3: number = quaternionNormalizationDivisor(
      axis3.x,
      axis3.y,
      axis3.z,
    );
    d3x = axis3.x / div3;
    d3y = axis3.y / div3;
    d3z = axis3.z / div3;
    len3 = Math.sqrt(d3x * d3x + d3y * d3y + d3z * d3z);
    a3 = len3 !== 0;
    unit3 = len3 === 1;
    z3x = a3 ? d3x * 0 : 0;
    z3y = a3 ? d3y * 0 : 0;
    z3z = a3 ? d3z * 0 : 0;

    z23x = z3x + z2x + z2y * z3z - z2z * z3y;
    z23y = z3y - z2x * z3z + z2y + z2z * z3x;
    z23z = z3z + z2x * z3y - z2y * z3x + z2z;
    z23w = 1 - z2x * z3x - z2y * z3y - z2z * z3z;

    z123x = z23x + z1x * z23w + z1y * z23z - z1z * z23y;
    z123y = z23y - z1x * z23z + z1y * z23w + z1z * z23x;
    z123z = z23z + z1x * z23y - z1y * z23x + z1z * z23w;
    z123w = z23w - z1x * z23x - z1y * z23y - z1z * z23z;

    cleanZero1 =
      !Object.is(z1x, -0) && !Object.is(z1y, -0) && !Object.is(z1z, -0);
    cleanZero2 =
      !Object.is(z2x, -0) && !Object.is(z2y, -0) && !Object.is(z2z, -0);
    cleanZero3 =
      !Object.is(z3x, -0) && !Object.is(z3y, -0) && !Object.is(z3z, -0);
    cleanZero23 =
      !Object.is(z23x, -0) && !Object.is(z23y, -0) && !Object.is(z23z, -0);
  }

  // Per-axis 3-slot trig cache: 3 axes * 3 slots (A=min, B=max, C=ref) * 5 doubles [deg, x, y, z, w].
  // Only non-zero (or -0) rig angles enter the cache, so `deg === cachedDeg` is bit-exact.
  let trigCache: Float64Array | undefined;

  function ensureTrigCache(): Float64Array {
    if (trigCache === undefined) {
      trigCache = new Float64Array(45);
      trigCache[0] = NaN;
      trigCache[5] = NaN;
      trigCache[10] = NaN;
      trigCache[15] = NaN;
      trigCache[20] = NaN;
      trigCache[25] = NaN;
      trigCache[30] = NaN;
      trigCache[35] = NaN;
      trigCache[40] = NaN;
    }
    return trigCache;
  }

  // Cached rig-angle box endpoints per composition axis for pinning slots A/B.
  let b1Min: number = NaN;
  let b1Max: number = NaN;
  let b2Min: number = NaN;
  let b2Max: number = NaN;
  let b3Min: number = NaN;
  let b3Max: number = NaN;

  // Cached unpacked native box clamp metadata keyed by liveClamp identity.
  let cachedClamp: IJointClamp | undefined;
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
    const constraint: IAutoMovieJointConstraint | null | undefined =
      owned !== undefined && owned.producer === liveClamp
        ? owned.constraint
        : undefined;
    if (constraint === null) {
      cachedIsPlainBox = true;
      cachedIsNull = true;
      return;
    }
    if (
      constraint !== undefined &&
      (constraint.swingTwist === undefined || constraint.swingTwist === null) &&
      (constraint.swingDeg === undefined || constraint.swingDeg === null)
    ) {
      cachedIsPlainBox = true;
      cachedIsNull = false;
      const fAllowed: IAutoMovieAngleRange | null = constraint.flexion;
      cachedFNull = fAllowed === null;
      cachedFMin = fAllowed !== null ? fAllowed.min : 0;
      cachedFMax = fAllowed !== null ? fAllowed.max : 0;

      const aAllowed: IAutoMovieAngleRange | null = constraint.abduction;
      cachedANull = aAllowed === null;
      cachedAMin = aAllowed !== null ? aAllowed.min : 0;
      cachedAMax = aAllowed !== null ? aAllowed.max : 0;

      // A hip's abduction and external-rotation ceilings rise with its flexion.
      cachedACeiling = prepareFlexedCeiling(constraint, "abduction");

      const tAllowed: IAutoMovieAngleRange | null = constraint.twist;
      cachedTNull = tAllowed === null;
      cachedTMin = tAllowed !== null ? tAllowed.min : 0;
      cachedTMax = tAllowed !== null ? tAllowed.max : 0;
      cachedTCeiling = prepareFlexedCeiling(constraint, "twist");

      if (hasBasis) {
        const rfMin: number = cachedFNull
          ? NaN
          : toRigBound(cachedFMin, hasFFrame, fNeutral, fSign);
        const rfMax: number = cachedFNull
          ? NaN
          : toRigBound(cachedFMax, hasFFrame, fNeutral, fSign);
        const raMin: number = cachedANull
          ? NaN
          : toRigBound(cachedAMin, hasAFrame, aNeutral, aSign);
        const raMax: number = cachedANull
          ? NaN
          : toRigBound(cachedAMax, hasAFrame, aNeutral, aSign);
        const rtMin: number = cachedTNull
          ? NaN
          : toRigBound(cachedTMin, hasTFrame, tNeutral, tSign);
        const rtMax: number = cachedTNull
          ? NaN
          : toRigBound(cachedTMax, hasTFrame, tNeutral, tSign);
        b1Min = order === 0 ? rfMin : order === 1 ? raMin : rtMin;
        b1Max = order === 0 ? rfMax : order === 1 ? raMax : rtMax;
        b2Min = order === 1 ? rfMin : raMin;
        b2Max = order === 1 ? rfMax : raMax;
        b3Min = order === 2 ? rfMin : rtMin;
        b3Max = order === 2 ? rfMax : rtMax;
      }
      return;
    }
    cachedIsPlainBox = false;
    cachedIsNull = false;
  }

  function composeAndScoreIntoSlot(
    buf: IScoreScratch,
    k: number,
    localX: number,
    localY: number,
    localZ: number,
    localW: number,
    f: number | null,
    a: number | null,
    t: number | null,
    jointObj: IAutoMovieJointPose | undefined,
    dist: number,
    requested: boolean,
    isRef: boolean,
  ): number {
    let x: number;
    let y: number;
    let z: number;
    let w: number;
    if (hasBasis) {
      const rF: number =
        f === null ? 0 : hasFFrame ? (f - fNeutral) / fSign : f;
      const rA: number =
        a === null ? 0 : hasAFrame ? (a - aNeutral) / aSign : a;
      const rT: number =
        t === null ? 0 : hasTFrame ? (t - tNeutral) / tSign : t;

      const deg1: number = order === 0 ? rF : order === 1 ? rA : rT;
      const deg2: number = order === 1 ? rF : rA;
      const deg3: number = order === 2 ? rF : rT;

      const nz1: boolean = a1 && (deg1 !== 0 || 1 / deg1 < 0);
      const nz2: boolean = a2 && (deg2 !== 0 || 1 / deg2 < 0);
      const nz3: boolean = a3 && (deg3 !== 0 || 1 / deg3 < 0);

      if (!nz1 && !nz2 && !nz3) {
        x = z123x;
        y = z123y;
        z = z123z;
        w = z123w;
      } else {
        const tc: Float64Array = ensureTrigCache();
        let q1x: number = z1x;
        let q1y: number = z1y;
        let q1z: number = z1z;
        let q1w: number = 1;
        if (nz1) {
          if (deg1 === tc[0]) {
            q1x = tc[1]!;
            q1y = tc[2]!;
            q1z = tc[3]!;
            q1w = tc[4]!;
          } else if (deg1 === tc[5]) {
            q1x = tc[6]!;
            q1y = tc[7]!;
            q1z = tc[8]!;
            q1w = tc[9]!;
          } else if (deg1 === tc[10]) {
            q1x = tc[11]!;
            q1y = tc[12]!;
            q1z = tc[13]!;
            q1w = tc[14]!;
          } else {
            const h1: number = (deg1 * DEG2RAD) / 2;
            const s1: number = unit1 ? Math.sin(h1) : Math.sin(h1) / len1;
            q1x = d1x * s1;
            q1y = d1y * s1;
            q1z = d1z * s1;
            q1w = Math.cos(h1);
            const slotOff: number = isRef
              ? 10
              : deg1 === b1Min || Number.isNaN(tc[0]!)
                ? 0
                : deg1 === b1Max || Number.isNaN(tc[5]!)
                  ? 5
                  : -1;
            if (slotOff >= 0) {
              tc[slotOff] = deg1;
              tc[slotOff + 1] = q1x;
              tc[slotOff + 2] = q1y;
              tc[slotOff + 3] = q1z;
              tc[slotOff + 4] = q1w;
            }
          }
        }
        if (!nz2 && !nz3) {
          if (cleanZero23 && (q1w > 0 || (q1w === 0 && 1 / q1w > 0))) {
            x = q1x + 0;
            y = q1y + 0;
            z = q1z + 0;
            w = q1w;
          } else {
            x = q1w * z23x + q1x * z23w + q1y * z23z - q1z * z23y;
            y = q1w * z23y - q1x * z23z + q1y * z23w + q1z * z23x;
            z = q1w * z23z + q1x * z23y - q1y * z23x + q1z * z23w;
            w = q1w * z23w - q1x * z23x - q1y * z23y - q1z * z23z;
          }
        } else {
          let q2x: number = 0;
          let q2y: number = 0;
          let q2z: number = 0;
          let q2w: number = 1;
          if (nz2) {
            if (deg2 === tc[15]) {
              q2x = tc[16]!;
              q2y = tc[17]!;
              q2z = tc[18]!;
              q2w = tc[19]!;
            } else if (deg2 === tc[20]) {
              q2x = tc[21]!;
              q2y = tc[22]!;
              q2z = tc[23]!;
              q2w = tc[24]!;
            } else if (deg2 === tc[25]) {
              q2x = tc[26]!;
              q2y = tc[27]!;
              q2z = tc[28]!;
              q2w = tc[29]!;
            } else {
              const h2: number = (deg2 * DEG2RAD) / 2;
              const s2: number = unit2 ? Math.sin(h2) : Math.sin(h2) / len2;
              q2x = d2x * s2;
              q2y = d2y * s2;
              q2z = d2z * s2;
              q2w = Math.cos(h2);
              const slotOff: number = isRef
                ? 25
                : deg2 === b2Min || Number.isNaN(tc[15]!)
                  ? 15
                  : deg2 === b2Max || Number.isNaN(tc[20]!)
                    ? 20
                    : -1;
              if (slotOff >= 0) {
                tc[slotOff] = deg2;
                tc[slotOff + 1] = q2x;
                tc[slotOff + 2] = q2y;
                tc[slotOff + 3] = q2z;
                tc[slotOff + 4] = q2w;
              }
            }
          }

          let q3x: number = 0;
          let q3y: number = 0;
          let q3z: number = 0;
          let q3w: number = 1;
          if (nz3) {
            if (deg3 === tc[30]) {
              q3x = tc[31]!;
              q3y = tc[32]!;
              q3z = tc[33]!;
              q3w = tc[34]!;
            } else if (deg3 === tc[35]) {
              q3x = tc[36]!;
              q3y = tc[37]!;
              q3z = tc[38]!;
              q3w = tc[39]!;
            } else if (deg3 === tc[40]) {
              q3x = tc[41]!;
              q3y = tc[42]!;
              q3z = tc[43]!;
              q3w = tc[44]!;
            } else {
              const h3: number = (deg3 * DEG2RAD) / 2;
              const s3: number = unit3 ? Math.sin(h3) : Math.sin(h3) / len3;
              q3x = d3x * s3;
              q3y = d3y * s3;
              q3z = d3z * s3;
              q3w = Math.cos(h3);
              const slotOff: number = isRef
                ? 40
                : deg3 === b3Min || Number.isNaN(tc[30]!)
                  ? 30
                  : deg3 === b3Max || Number.isNaN(tc[35]!)
                    ? 35
                    : -1;
              if (slotOff >= 0) {
                tc[slotOff] = deg3;
                tc[slotOff + 1] = q3x;
                tc[slotOff + 2] = q3y;
                tc[slotOff + 3] = q3z;
                tc[slotOff + 4] = q3w;
              }
            }
          }

          let bx: number;
          let by: number;
          let bz: number;
          let bw: number;
          if (nz2 && nz3) {
            bx = q2w * q3x + q2x * q3w + q2y * q3z - q2z * q3y;
            by = q2w * q3y - q2x * q3z + q2y * q3w + q2z * q3x;
            bz = q2w * q3z + q2x * q3y - q2y * q3x + q2z * q3w;
            bw = q2w * q3w - q2x * q3x - q2y * q3y - q2z * q3z;
          } else if (nz2) {
            if (cleanZero3 && (q2w > 0 || (q2w === 0 && 1 / q2w > 0))) {
              bx = q2x + 0;
              by = q2y + 0;
              bz = q2z + 0;
              bw = q2w;
            } else {
              bx = q2w * z3x + q2x + q2y * z3z - q2z * z3y;
              by = q2w * z3y - q2x * z3z + q2y + q2z * z3x;
              bz = q2w * z3z + q2x * z3y - q2y * z3x + q2z;
              bw = q2w - q2x * z3x - q2y * z3y - q2z * z3z;
            }
          } else {
            if (cleanZero2 && (q3w > 0 || (q3w === 0 && 1 / q3w > 0))) {
              bx = q3x + 0;
              by = q3y + 0;
              bz = q3z + 0;
              bw = q3w;
            } else {
              bx = q3x + z2x * q3w + z2y * q3z - z2z * q3y;
              by = q3y - z2x * q3z + z2y * q3w + z2z * q3x;
              bz = q3z + z2x * q3y - z2y * q3x + z2z * q3w;
              bw = q3w - z2x * q3x - z2y * q3y - z2z * q3z;
            }
          }

          if (!nz1 && cleanZero1 && (bw > 0 || (bw === 0 && 1 / bw > 0))) {
            x = bx + 0;
            y = by + 0;
            z = bz + 0;
            w = bw;
          } else {
            x = q1w * bx + q1x * bw + q1y * bz - q1z * by;
            y = q1w * by - q1x * bz + q1y * bw + q1z * bx;
            z = q1w * bz + q1x * by - q1y * bx + q1z * bw;
            w = q1w * bw - q1x * bx - q1y * by - q1z * bz;
          }
        }
      }
    } else if (composeInto !== undefined) {
      const qBuf: Float64Array = buf.qBuf;
      composeInto(qBuf, 0, f, a, t);
      x = qBuf[0]!;
      y = qBuf[1]!;
      z = qBuf[2]!;
      w = qBuf[3]!;
    } else {
      const q: IAutoMovieQuaternion = compose(
        jointObj ?? { flexion: f, abduction: a, twist: t },
      );
      x = q.x;
      y = q.y;
      z = q.z;
      w = q.w;
    }

    let na: number = x;
    let nb: number = y;
    let nc: number = z;
    let nd: number = w;
    let squared: number = x * x + y * y + z * z + w * w;
    if (
      squared < ORDINARY_QUATERNION_SQUARED_MIN ||
      squared > ORDINARY_QUATERNION_SQUARED_MAX
    ) {
      const divisor: number = quaternionNormalizationDivisor(x, y, z, w);
      if (divisor !== 1) {
        na = x / divisor;
        nb = y / divisor;
        nc = z / divisor;
        nd = w / divisor;
        squared = na * na + nb * nb + nc * nc + nd * nd;
      }
    }
    const len: number = Math.sqrt(squared);
    let nx: number;
    let ny: number;
    let nz: number;
    let nw: number;
    if (len === 0) {
      nx = 0;
      ny = 0;
      nz = 0;
      nw = 1;
    } else {
      const inv: number = 1 / len;
      nx = na * inv;
      ny = nb * inv;
      nz = nc * inv;
      nw = nd * inv;
    }
    const px: number = localX * nx;
    const py: number = localY * ny;
    const pz: number = localZ * nz;
    const pw: number = localW * nw;
    let dotSum: number = 0;
    dotSum += px;
    dotSum += py;
    dotSum += pz;
    dotSum += pw;
    let mag: number = 0;
    mag += Math.abs(px);
    mag += Math.abs(py);
    mag += Math.abs(pz);
    mag += Math.abs(pw);

    const val: number = Math.abs(dotSum);
    const err: number = (GAMMA * mag) / ONE_MINUS_GAMMA + ERROR_FLOOR;
    buf.f[k] = f === null ? 0 : f;
    buf.a[k] = a === null ? 0 : a;
    buf.t[k] = t === null ? 0 : t;
    buf.nullMask[k] =
      (f === null ? 1 : 0) | (a === null ? 2 : 0) | (t === null ? 4 : 0);
    if (requested) {
      buf.qx[k] = x;
      buf.qy[k] = y;
      buf.qz[k] = z;
      buf.qw[k] = w;
    }
    buf.value[k] = val;
    buf.error[k] = err;
    buf.distance[k] = dist;
    return val;
  }

  function finishSelection(
    buf: IScoreScratch,
    count: number,
    maxVal: number,
    maxErr: number,
    refBone: AutoMovieHumanoidBone,
    referenceObj: IAutoMovieJointPose | undefined,
    requested: boolean,
    hasForeignSlots: boolean,
  ): IJointProjectionEvaluation {
    const low: number = maxVal - maxErr;
    const high: number = maxVal + maxErr;
    const candVal: Float64Array = buf.value;
    const candErr: Float64Array = buf.error;
    const candDist: Float64Array = buf.distance;
    let bestIndex: number = 0;
    let bestDistance: number = Infinity;
    for (let k: number = 0; k < count; ++k) {
      const val: number = candVal[k]!;
      const err: number = candErr[k]!;
      const dist: number = candDist[k]!;
      if (val + err >= low && high >= val - err && dist < bestDistance) {
        bestIndex = k;
        bestDistance = dist;
      }
    }
    let bestJoint: IAutoMovieJointPose;
    if (hasForeignSlots && buf.joints !== undefined && buf.joints[bestIndex] !== undefined) {
      bestJoint = buf.joints[bestIndex]!;
    } else if (bestIndex === 0 && referenceObj !== undefined) {
      bestJoint = referenceObj;
    } else {
      const m: number = buf.nullMask[bestIndex]!;
      bestJoint = {
        bone:
          hasForeignSlots && buf.bones !== undefined
            ? buf.bones[bestIndex]!
            : refBone,
        flexion: (m & 1) !== 0 ? null : buf.f[bestIndex]!,
        abduction: (m & 2) !== 0 ? null : buf.a[bestIndex]!,
        twist: (m & 4) !== 0 ? null : buf.t[bestIndex]!,
      };
    }
    return requested
      ? {
          joint: bestJoint,
          quaternion: {
            x: buf.qx[bestIndex]!,
            y: buf.qy[bestIndex]!,
            z: buf.qz[bestIndex]!,
            w: buf.qw[bestIndex]!,
          },
        }
      : bestJoint;
  }

  function continueGeneral(
    buf: IScoreScratch,
    borrowed: boolean,
    startPair: number,
    initialLiveClamp: IJointClamp | undefined,
    count: number,
    maxVal: number,
    maxErr: number,
    localX: number,
    localY: number,
    localZ: number,
    localW: number,
    refBone: AutoMovieHumanoidBone,
    refF: number | null,
    refA: number | null,
    refT: number | null,
    origin0: number,
    origin1: number,
    referenceObj: IAutoMovieJointPose | undefined,
    pairs: readonly number[],
    props: Pick<AutoMovieEngineMotionJointProjection.IProps, "clamp">,
    initialClamp: IJointClamp,
    initialNative: boolean,
    admitFn: IJointProjectionClamp["admit"] | undefined,
    requested: boolean,
  ): IJointProjectionEvaluation {
    const cap: number = buf.capacity;
    if (buf.bones === undefined || buf.bones.length < cap)
      buf.bones = new Array<AutoMovieHumanoidBone>(cap);
    if (buf.joints === undefined || buf.joints.length < cap)
      buf.joints = new Array<IAutoMovieJointPose | undefined>(cap);
    const bones: AutoMovieHumanoidBone[] = buf.bones;
    const joints: (IAutoMovieJointPose | undefined)[] = buf.joints;
    for (let k: number = 0; k < count; ++k) {
      bones[k] = refBone;
      joints[k] = k === 0 ? referenceObj : undefined;
    }
    const candF: Float64Array = buf.f;
    const candA: Float64Array = buf.a;
    const candT: Float64Array = buf.t;
    const candNull: Uint8Array = buf.nullMask;
    const candErr: Float64Array = buf.error;
    try {
      for (let pair: number = startPair; pair < pairs.length; pair += 2) {
        let cf: number | null = refF;
        let ca: number | null = refA;
        let ct: number | null = refT;
        const r0: number = pairs[pair]!;
        const v0: number = hasFrame0 ? sign0 * r0 + neutral0 : r0;
        if (slot0 === 0) cf = v0;
        else if (slot0 === 1) ca = v0;
        else ct = v0;
        if (hasSecond) {
          const r1: number = pairs[pair + 1]!;
          const v1: number = hasFrame1 ? sign1 * r1 + neutral1 : r1;
          if (slot1 === 0) cf = v1;
          else if (slot1 === 1) ca = v1;
          else ct = v1;
        }

        const liveClamp: IJointClamp =
          pair === startPair && initialLiveClamp !== undefined
            ? initialLiveClamp
            : props.clamp;
        if (liveClamp !== cachedClamp) refreshClampCache(liveClamp);
        let admittedBone: AutoMovieHumanoidBone;
        let admittedJoint: IAutoMovieJointPose | undefined;
        if (cachedIsPlainBox) {
          if (!cachedIsNull) {
            if (cf !== null)
              cf = cachedFNull
                ? 0
                : cf < cachedFMin
                  ? cachedFMin
                  : cf > cachedFMax
                    ? cachedFMax
                    : cf;
            if (ca !== null) {
              if (cachedANull) ca = 0;
              else {
                const maxA: number =
                  cachedACeiling === null ? cachedAMax : cachedACeiling(cf);
                ca = ca < cachedAMin ? cachedAMin : ca > maxA ? maxA : ca;
              }
            }
            if (ct !== null) {
              if (cachedTNull) ct = 0;
              else {
                const maxT: number =
                  cachedTCeiling === null ? cachedTMax : cachedTCeiling(cf);
                ct = ct < cachedTMin ? cachedTMin : ct > maxT ? maxT : ct;
              }
            }
          }
          admittedBone = refBone;
          admittedJoint = undefined;
        } else {
          const candidatePose: IAutoMovieJointPose = {
            bone: refBone,
            flexion: cf,
            abduction: ca,
            twist: ct,
          };
          let admitted: IAutoMovieJointPose;
          if (admitFn !== undefined) {
            admitted = admitFn(liveClamp, candidatePose);
          } else {
            const isNative: boolean =
              liveClamp === initialClamp
                ? initialNative
                : borrowClampJoint(liveClamp) !== undefined;
            if (isNative) {
              admitted = liveClamp(candidatePose);
            } else {
              const shown: IAutoMovieJointPose = Reflect.apply(
                liveClamp,
                props,
                [candidatePose],
              );
              admitted = {
                bone: shown.bone,
                flexion: shown.flexion,
                abduction: shown.abduction,
                twist: shown.twist,
              };
            }
          }
          admittedBone = admitted.bone;
          cf = admitted.flexion;
          ca = admitted.abduction;
          ct = admitted.twist;
          admittedJoint = admitted;
        }

        const mask: number =
          (cf === null ? 1 : 0) | (ca === null ? 2 : 0) | (ct === null ? 4 : 0);
        const fv: number = cf === null ? 0 : cf;
        const av: number = ca === null ? 0 : ca;
        const tv: number = ct === null ? 0 : ct;
        let duplicate: boolean = false;
        for (let k: number = 0; k < count; ++k) {
          if (
            candNull[k] === mask &&
            bones[k] === admittedBone &&
            ((mask & 1) !== 0 || sameDouble(candF[k]!, fv)) &&
            ((mask & 2) !== 0 || sameDouble(candA[k]!, av)) &&
            ((mask & 4) !== 0 || sameDouble(candT[k]!, tv))
          ) {
            duplicate = true;
            break;
          }
        }
        if (duplicate) continue;

        const d0: number =
          ((slot0 === 0 ? cf : slot0 === 1 ? ca : ct) ?? zero0) - origin0;
        let distance: number = d0 * d0;
        if (hasSecond) {
          const d1: number =
            ((slot1 === 0 ? cf : slot1 === 1 ? ca : ct) ?? zero1) - origin1;
          distance += d1 * d1;
        }
        bones[count] = admittedBone;
        joints[count] = admittedJoint;
        const val: number = composeAndScoreIntoSlot(
          buf,
          count,
          localX,
          localY,
          localZ,
          localW,
          cf,
          ca,
          ct,
          admittedJoint,
          distance,
          requested,
          false,
        );
        if (val > maxVal) {
          maxVal = val;
          maxErr = candErr[count]!;
        }
        ++count;
      }
      return finishSelection(
        buf,
        count,
        maxVal,
        maxErr,
        refBone,
        referenceObj,
        requested,
        true,
      );
    } finally {
      for (let k: number = 0; k < count; ++k) joints[k] = undefined;
      if (borrowed) sharedBusy = false;
    }
  }

  function runScore(
    localX: number,
    localY: number,
    localZ: number,
    localW: number,
    refBone: AutoMovieHumanoidBone,
    refF: number | null,
    refA: number | null,
    refT: number | null,
    referenceObj: IAutoMovieJointPose | undefined,
    pairs: readonly number[],
    props: Pick<AutoMovieEngineMotionJointProjection.IProps, "clamp">,
    initialClamp: IJointClamp,
    initialNative: boolean,
    admitFn: IJointProjectionClamp["admit"] | undefined,
    requested: boolean,
  ): IJointProjectionEvaluation {
    const maxCandidates: number = 1 + (pairs.length >> 1);
    let buf: IScoreScratch;
    let borrowed: boolean;
    if (!sharedBusy) {
      if (sharedScratch.capacity < maxCandidates)
        sharedScratch = createScratch(Math.max(32, maxCandidates));
      buf = sharedScratch;
      sharedBusy = true;
      borrowed = true;
    } else {
      buf = createScratch(Math.max(32, maxCandidates));
      borrowed = false;
    }

    const origin0: number =
      (slot0 === 0 ? refF : slot0 === 1 ? refA : refT) ?? zero0;
    const origin1: number = hasSecond
      ? ((slot1 === 0 ? refF : slot1 === 1 ? refA : refT) ?? zero1)
      : 0;

    // If custom compose (no basis & no composeInto) could re-enter or throw, run under general try/finally.
    if (!hasBasis && composeInto === undefined) {
      let maxVal: number;
      let maxErr: number;
      try {
        maxVal = composeAndScoreIntoSlot(
          buf,
          0,
          localX,
          localY,
          localZ,
          localW,
          refF,
          refA,
          refT,
          referenceObj,
          0,
          requested,
          true,
        );
        maxErr = buf.error[0]!;
      } catch (err) {
        if (borrowed) sharedBusy = false;
        throw err;
      }
      return continueGeneral(
        buf,
        borrowed,
        0,
        undefined,
        1,
        maxVal,
        maxErr,
        localX,
        localY,
        localZ,
        localW,
        refBone,
        refF,
        refA,
        refT,
        origin0,
        origin1,
        referenceObj,
        pairs,
        props,
        initialClamp,
        initialNative,
        admitFn,
        requested,
      );
    }

    const candF: Float64Array = buf.f;
    const candA: Float64Array = buf.a;
    const candT: Float64Array = buf.t;
    const candNull: Uint8Array = buf.nullMask;
    const candErr: Float64Array = buf.error;

    let maxVal: number = composeAndScoreIntoSlot(
      buf,
      0,
      localX,
      localY,
      localZ,
      localW,
      refF,
      refA,
      refT,
      referenceObj,
      0,
      requested,
      true,
    );
    let maxErr: number = candErr[0]!;
    let count: number = 1;

    const pairsLen: number = pairs.length;
    for (let pair: number = 0; pair < pairsLen; pair += 2) {
      const liveClamp: IJointClamp = props.clamp;
      if (liveClamp !== cachedClamp) refreshClampCache(liveClamp);
      if (!cachedIsPlainBox) {
        return continueGeneral(
          buf,
          borrowed,
          pair,
          liveClamp,
          count,
          maxVal,
          maxErr,
          localX,
          localY,
          localZ,
          localW,
          refBone,
          refF,
          refA,
          refT,
          origin0,
          origin1,
          referenceObj,
          pairs,
          props,
          initialClamp,
          initialNative,
          admitFn,
          requested,
        );
      }

      let cf: number | null = refF;
      let ca: number | null = refA;
      let ct: number | null = refT;
      const r0: number = pairs[pair]!;
      const v0: number = hasFrame0 ? sign0 * r0 + neutral0 : r0;
      if (slot0 === 0) cf = v0;
      else if (slot0 === 1) ca = v0;
      else ct = v0;
      if (hasSecond) {
        const r1: number = pairs[pair + 1]!;
        const v1: number = hasFrame1 ? sign1 * r1 + neutral1 : r1;
        if (slot1 === 0) cf = v1;
        else if (slot1 === 1) ca = v1;
        else ct = v1;
      }

      if (!cachedIsNull) {
        if (cf !== null)
          cf = cachedFNull
            ? 0
            : cf < cachedFMin
              ? cachedFMin
              : cf > cachedFMax
                ? cachedFMax
                : cf;
        if (ca !== null) {
          if (cachedANull) ca = 0;
          else {
            const maxA: number =
              cachedACeiling === null ? cachedAMax : cachedACeiling(cf);
            ca = ca < cachedAMin ? cachedAMin : ca > maxA ? maxA : ca;
          }
        }
        if (ct !== null) {
          if (cachedTNull) ct = 0;
          else {
            const maxT: number =
              cachedTCeiling === null ? cachedTMax : cachedTCeiling(cf);
            ct = ct < cachedTMin ? cachedTMin : ct > maxT ? maxT : ct;
          }
        }
      }

      const mask: number =
        (cf === null ? 1 : 0) | (ca === null ? 2 : 0) | (ct === null ? 4 : 0);
      const fv: number = cf === null ? 0 : cf;
      const av: number = ca === null ? 0 : ca;
      const tv: number = ct === null ? 0 : ct;

      let duplicate: boolean = false;
      if (slot0 === 0) {
        for (let k: number = 0; k < count; ++k) {
          if (candNull[k] !== mask) continue;
          if ((mask & 1) === 0 && !sameDouble(candF[k]!, fv)) continue;
          if ((mask & 2) === 0 && !sameDouble(candA[k]!, av)) continue;
          if ((mask & 4) === 0 && !sameDouble(candT[k]!, tv)) continue;
          duplicate = true;
          break;
        }
      } else if (slot0 === 1) {
        for (let k: number = 0; k < count; ++k) {
          if (candNull[k] !== mask) continue;
          if ((mask & 2) === 0 && !sameDouble(candA[k]!, av)) continue;
          if ((mask & 1) === 0 && !sameDouble(candF[k]!, fv)) continue;
          if ((mask & 4) === 0 && !sameDouble(candT[k]!, tv)) continue;
          duplicate = true;
          break;
        }
      } else {
        for (let k: number = 0; k < count; ++k) {
          if (candNull[k] !== mask) continue;
          if ((mask & 4) === 0 && !sameDouble(candT[k]!, tv)) continue;
          if ((mask & 1) === 0 && !sameDouble(candF[k]!, fv)) continue;
          if ((mask & 2) === 0 && !sameDouble(candA[k]!, av)) continue;
          duplicate = true;
          break;
        }
      }
      if (duplicate) continue;

      const d0: number =
        ((slot0 === 0 ? cf : slot0 === 1 ? ca : ct) ?? zero0) - origin0;
      let distance: number = d0 * d0;
      if (hasSecond) {
        const d1: number =
          ((slot1 === 0 ? cf : slot1 === 1 ? ca : ct) ?? zero1) - origin1;
        distance += d1 * d1;
      }

      const val: number = composeAndScoreIntoSlot(
        buf,
        count,
        localX,
        localY,
        localZ,
        localW,
        cf,
        ca,
        ct,
        undefined,
        distance,
        requested,
        false,
      );
      if (val > maxVal) {
        maxVal = val;
        maxErr = candErr[count]!;
      }
      ++count;
    }

    const result: IJointProjectionEvaluation = finishSelection(
      buf,
      count,
      maxVal,
      maxErr,
      refBone,
      referenceObj,
      requested,
      false,
    );
    if (borrowed) sharedBusy = false;
    return result;
  }

  const scorer: IJointProjectionScorer = (
    local: IAutoMovieQuaternion,
    reference: IAutoMovieJointPose,
    pairs: readonly number[],
    clamp: IJointProjectionClamp,
    requested: boolean,
  ): IJointProjectionEvaluation =>
    runScore(
      local.x,
      local.y,
      local.z,
      local.w,
      reference.bone,
      reference.flexion,
      reference.abduction,
      reference.twist,
      reference,
      pairs,
      clamp.props,
      clamp.initial,
      clamp.nativeInitial,
      clamp.admit,
      requested,
    );

  scorer.scoreScalar = (
    localX: number,
    localY: number,
    localZ: number,
    localW: number,
    refBone: AutoMovieHumanoidBone,
    refF: number | null,
    refA: number | null,
    refT: number | null,
    pairs: readonly number[],
    props: Pick<AutoMovieEngineMotionJointProjection.IProps, "clamp">,
    initialClamp: IJointClamp,
    requested: boolean,
  ): IJointProjectionEvaluation =>
    runScore(
      localX,
      localY,
      localZ,
      localW,
      refBone,
      refF,
      refA,
      refT,
      undefined,
      pairs,
      props,
      initialClamp,
      true,
      undefined,
      requested,
    );

  return scorer;
}

function axisSlot(axis: AutoMovieClinicalAxis): 0 | 1 | 2 {
  return axis === "flexion" ? 0 : axis === "abduction" ? 1 : 2;
}

function sameDouble(a: number, b: number): boolean {
  return a === b
    ? a !== 0 || 1 / a === 1 / b
    : Number.isNaN(a) && Number.isNaN(b);
}

function toRigBound(
  value: number,
  hasFrame: boolean,
  neutral: number,
  sign: number,
): number {
  return hasFrame ? (value - neutral) / sign : value;
}
