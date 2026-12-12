import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanArmObstacles,
  preparePosedHumanArmClearance,
} from "../../arm-clearance/HumanArmClearance";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import type { IHumanAuditPreparedShapes } from "../../collider-audit/IHumanAuditPreparedShapes";
import type { IHumanAuditProbeBall } from "../../collider-audit/IHumanAuditProbeBall";
import { prepareArm as autoMovieMotionHumanAuditTanglePrepareArm } from "../../collider-audit/auto-movie-motion-human-audit-tangle/prepareArm";
import { prepareMotionHumanAuditShapes } from "../../collider-audit/prepareMotionHumanAuditShapes";
import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import {
  prepareStandStance,
} from "../../foot-support/prepareStandStance";
import { humanArmSwingAbduction as abduction } from "../humanArmSwingAbduction";
import { prepareHumanArmOvershoot } from "../kinematics/prepareHumanArmOvershoot";
import type { IPrepareHumanArmRoomRead } from "../solver/IPrepareHumanArmRoomRead";
import { prepareHumanArmRoom } from "../solver/prepareHumanArmRoom";
import { HUMAN_ARM_SWING_SPAN } from "./HUMAN_ARM_SWING_SPAN";
import type { HumanArmSwingAngles } from "./HumanArmSwingAngles";
import type {
  HumanArmSwingBaseline as Baseline,
} from "./HumanArmSwingBaseline";
import type { HumanArmSwingEntered } from "./HumanArmSwingEntered";
import type {
  IPreparedHumanArmSwingClearance as IPreparedSwingClearance,
} from "./IPreparedHumanArmSwingClearance";
import { humanArmSwingPrecision } from "./humanArmSwingPrecision";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

const NEAR_FOREARM_MARGIN: number = 1e-6;

const READ_LEFT: ReturnType<typeof prepareReadArm> = prepareReadArm("left");
const READ_RIGHT: ReturnType<typeof prepareReadArm> = prepareReadArm("right");
const POSED_LEFT: ReturnType<typeof preparePosedHumanArmClearance> =
  preparePosedHumanArmClearance("left");
const POSED_RIGHT: ReturnType<typeof preparePosedHumanArmClearance> =
  preparePosedHumanArmClearance("right");

/**
 * The exact pose search, or a final-arm certificate in a stride-maximum
 * reduction.
 */
export function prepareHumanArmSwingClearance(
  body: IAutoMovieMotionHumanBody,
): (sides: readonly AutoMovieHumanSide[]) => (
  cap?: number,
  order?: readonly AutoMovieHumanSide[],
) => IPreparedSwingClearance {
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(body);
  const posing: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const placement: ReturnType<typeof prepareHumanColliderPlacement> = prepareHumanColliderPlacement(body);
  const precision: number = humanArmSwingPrecision(body);
  return (sides: readonly AutoMovieHumanSide[]): ReturnType<ReturnType<typeof prepareHumanArmSwingClearance>> => {
    const prepared: Partial<Record<AutoMovieHumanSide, ISwungArm>> = {};
    if (sides.length !== 0) {
      const bones: IAutoMovieResolvedBones = posing(resolve(
        prepareStandStance(body)({ x: 0, y: 0, z: 0 }, 0, body.relaxed),
      ).pose);
      const standing: IPrepareHumanArmRoomRead = { bones, placed: placement(bones) };
      for (const side of new Set(sides))
        prepared[side] = prepareSwungArm(body, standing, side);
    }
    return (
      cap: number = HUMAN_ARM_SWING_SPAN,
      order: readonly AutoMovieHumanSide[] = sides,
    ): IPreparedSwingClearance => {
      // A half turn spans the possible abduction from a hanging arm.
      const limit: number = Math.min(cap, 180);
      const arms: readonly ISwungArm[] = order.map(
        (side: AutoMovieHumanSide): ISwungArm => prepared[side]!,
      );
      return {
        baseline: (entered?: HumanArmSwingEntered): readonly Baseline[] =>
          arms.map((arm: ISwungArm): Baseline => deeper(arm, entered)),
        write,
      };

      function write(
        posture: IAutoMovieMotionHumanPosture,
        resolved?: IAutoMoviePose,
        maxima?: Readonly<Record<AutoMovieHumanSide, number>>,
        hinted?: HumanArmSwingAngles,
        held?: readonly Baseline[],
        entered?: HumanArmSwingEntered,
      ): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPosture, IAutoMovieMotionError>;
      function write(
        posture: IAutoMovieMotionHumanPosture,
        resolved?: IAutoMoviePose,
        maxima?: Readonly<Record<AutoMovieHumanSide, number>>,
        hinted?: HumanArmSwingAngles,
        held?: readonly Baseline[],
        entered?: HumanArmSwingEntered,
        at?: number,
      ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;
      function write(
        posture: IAutoMovieMotionHumanPosture,
        resolved?: IAutoMoviePose,
        maxima?: Readonly<Record<AutoMovieHumanSide, number>>,
        hinted?: HumanArmSwingAngles,
        held?: readonly Baseline[],
        entered?: HumanArmSwingEntered,
        at?: number,
      ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
        let pose: IAutoMoviePose = resolved ?? resolve(posture).pose;
        let currentRead: IPrepareHumanArmRoomRead | undefined;
        const joints: IAutoMovieMotionHumanPosture["joints"] = {
          ...posture.joints,
        };
        for (let index: number = 0; index < arms.length; index++) {
          const side: ISwungArm = arms[index]!;
          const { left, upper, lower, hand, read, posed, roomed }: ISwungArm = side;
          if ((left ? posture.limbs.leftArm : posture.limbs.rightArm) !== undefined)
            continue;
          const arm: IAutoMovieMotionHumanArmClearance.IArm = read(pose);
          // A later arm measures its room against the earlier arm's exact pose.
          // Only the last arm can discard a phase that cannot raise its running maximum.
          const maximum: number | undefined =
            index + 1 === arms.length
              ? left
                ? maxima?.left
                : maxima?.right
              : undefined;
          const original: number = abduction(posture.joints[upper]);
          const baseAbduction: number = arm.upper[1];
          const span: number =
            at === undefined
              ? limit
              : Math.max(
                  0,
                  Math.min(
                    limit,
                    (body.projection.values(
                      upper,
                      arm.upper[0],
                      baseAbduction + limit,
                      arm.upper[2],
                    ).abduction ?? 0) - baseAbduction,
                  ),
                );
          function wins(added: number): boolean {
            return (
              maximum === undefined || baseAbduction + added - original > maximum
            );
          }
          const canWin: boolean = wins(span);
          if (at === undefined && !canWin) continue;

          // Every candidate turns this arm alone, so the rest of the body is
          // posed and placed once for the search (`prepareHumanArmRoom`), which
          // reads each candidate's room as `HumanArmClearance.prepareRoom` does.
          let readState: IPrepareHumanArmRoomRead | undefined = currentRead;
          if (readState === undefined) {
            const bones: IAutoMovieResolvedBones = posing(pose);
            readState = { bones, placed: placement(bones) };
            currentRead = readState;
          }
          const baseline: Baseline = held?.[index] ?? deeper(side, entered);
          let room: ReturnType<ReturnType<typeof prepareHumanArmRoom>> | undefined;
          const candidateUpper: [number, number, number] = [
            arm.upper[0],
            baseAbduction,
            arm.upper[2],
          ];
          const candidateArm: IAutoMovieMotionHumanArmClearance.IArm = {
            upper: candidateUpper,
            lower: arm.lower,
            hand: arm.hand,
          };
          function short(a: number): boolean {
            candidateUpper[1] = baseAbduction + a;
            if (room === undefined) {
              room = roomed(
                pose,
                [],
                baseline,
                readState,
                HUMAN_ARM_SWING_TOLERANCE,
              );
            }
            return room(candidateArm, a === 0) > HUMAN_ARM_SWING_TOLERANCE;
          }
          // Check the base pose directly before constructing `roomed(pose, ...)`,
          // avoiding `preparePose` and full-body obstacle hull framing whenever
          // the arm already clears at `a = 0`.
          const needsRoom: boolean =
            Object.is(baseAbduction + 0, baseAbduction) &&
            armMatchesPose(
              pose,
              upper,
              lower,
              hand,
              arm.upper,
              arm.lower,
              arm.hand,
            )
              ? basePoseNeedsRoom(side, readState, baseline)
              : short(0);
          const capped: boolean = needsRoom && (span === 0 || short(span));
          if (at !== undefined && capped)
            return refuseHumanMotion({
              kind: "reach",
              axis: "clearance.armSwing",
              value: cap,
              reason: `at ${at.toFixed(3)} s the ${upper} cannot clear within ${cap} degrees of added abduction`,
              fix: "allow more abduction or change the gait's arm angles",
            });
          if (!canWin) continue;
          const added: number = !needsRoom
            ? 0
            : capped
              ? span
              : maximum === undefined || maximum === 0
                ? hintedAngle(
                    short,
                    left ? hinted?.left : hinted?.right,
                    precision,
                    span,
                  )
                : winningAngle(short, wins, precision, span);
          const clearUpper: readonly [number, number, number] = [
            arm.upper[0],
            baseAbduction + added,
            arm.upper[2],
          ];
          joints[upper] = clearUpper;
          // The next arm reads the pose this arm was written into; when the arm
          // stays bit-identical in `pose`, the already-posed bones and colliders
          // remain exact for the next arm.
          if (index + 1 < arms.length) {
            if (
              added !== 0 ||
              !armMatchesPose(
                pose,
                upper,
                lower,
                hand,
                clearUpper,
                arm.lower,
                arm.hand,
              )
            ) {
              pose = posed(pose, {
                upper: clearUpper,
                lower: arm.lower,
                hand: arm.hand,
              });
              currentRead = undefined;
            }
          }
        }
        return { success: true, value: { ...posture, joints } };
      }
    };
  };

  /** Bind one selected side to the body's shared standing measurement. */
  function prepareSwungArm(
    body: IAutoMovieMotionHumanBody,
    standing: IPrepareHumanArmRoomRead,
    side: AutoMovieHumanSide,
  ): ISwungArm {
    const left: boolean = side === "left";
    const arm: ISwungArm = {
      left,
      upper: left ? "leftUpperArm" : "rightUpperArm",
      lower: left ? "leftLowerArm" : "rightLowerArm",
      hand: left ? "leftHand" : "rightHand",
      elbowIndex: AutoMovieEngineBoneIndex[left ? "leftLowerArm" : "rightLowerArm"],
      wristIndex: AutoMovieEngineBoneIndex[left ? "leftHand" : "rightHand"],
      otherUpper: left ? "rightUpperArm" : "leftUpperArm",
      otherLower: left ? "rightLowerArm" : "leftLowerArm",
      forearmRadius: body.measure.forearmRadius,
      quiet: stance(body, side, standing),
      read: left ? READ_LEFT : READ_RIGHT,
      posed: left ? POSED_LEFT : POSED_RIGHT,
      roomed: prepareHumanArmRoom(body, side),
      obstacles: prepareHumanArmObstacles(body, [left ? "right" : "left"]),
      overshoot: prepareHumanArmOvershoot(body, side, [], false),
      tangle: autoMovieMotionHumanAuditTanglePrepareArm(body, side),
    };
    return arm;
  }
}

/**
 * Whether replacing an arm's three joints in `pose` leaves every joint entry
 * bit-identical, so `pose` and its resolved bones/colliders can be reused.
 */
function armMatchesPose(
  pose: IAutoMoviePose,
  upper: AutoMovieHumanoidBone,
  lower: AutoMovieHumanoidBone,
  hand: AutoMovieHumanoidBone,
  upperAngles: readonly [number, number, number],
  lowerAngles: readonly [number, number, number],
  handAngles: readonly [number, number, number],
): boolean {
  const joints: readonly IAutoMovieJointPose[] = pose.joints;
  for (let i: number = 0; i < joints.length; ++i) {
    const joint: IAutoMovieJointPose = joints[i]!;
    const bone: AutoMovieHumanoidBone = joint.bone;
    if (bone === upper) {
      if (
        !Object.is(joint.flexion, upperAngles[0]) ||
        !Object.is(joint.abduction, upperAngles[1]) ||
        !Object.is(joint.twist, upperAngles[2])
      )
        return false;
    } else if (bone === lower) {
      if (
        !Object.is(joint.flexion, lowerAngles[0]) ||
        !Object.is(joint.abduction, lowerAngles[1]) ||
        !Object.is(joint.twist, lowerAngles[2])
      )
        return false;
    } else if (bone === hand) {
      if (
        !Object.is(joint.flexion, handAngles[0]) ||
        !Object.is(joint.abduction, handAngles[1]) ||
        !Object.is(joint.twist, handAngles[2])
      )
        return false;
    }
  }
  return true;
}

/**
 * The room over its baseline a clearing leaves, degrees (provisional: a
 * twentieth of a degree, a quarter of a millimetre at the elbow).
 */
const HUMAN_ARM_SWING_TOLERANCE: number = 0.05;

/** An arm handed on lying deeper may stay as deep as it entered. */
function deeper({ left, quiet }: ISwungArm, entered?: HumanArmSwingEntered): Baseline {
  const handed: Baseline | undefined = left ? entered?.left : entered?.right;
  return handed === undefined
    ? quiet
    : {
        forearm: Math.max(quiet.forearm, handed.forearm),
        segments: Math.max(quiet.segments, handed.segments),
      };
}

/**
 * What every clearing reads of one arm.
 */
interface ISwungArm {
  /**
   * Whether it is the left.
   */
  left: boolean;

  /**
   * Its upper arm.
   */
  upper: "leftUpperArm" | "rightUpperArm";

  /**
   * Its lower arm.
   */
  lower: "leftLowerArm" | "rightLowerArm";

  /**
   * Its hand.
   */
  hand: "leftHand" | "rightHand";

  /**
   * Its elbow bone slot.
   */
  elbowIndex: number;

  /**
   * Its wrist bone slot.
   */
  wristIndex: number;

  /**
   * The opposite upper arm bone name for obstacle presence metadata.
   */
  otherUpper: AutoMovieHumanoidBone;

  /**
   * The opposite lower arm bone name for obstacle presence metadata.
   */
  otherLower: AutoMovieHumanoidBone;

  /**
   * Forearm radius, metres, for conservative base-pose obstacle culling.
   */
  forearmRadius: number;

  /**
   * The room the quiet stance lacks.
   */
  quiet: Baseline;

  /**
   * Its joint angles in a pose.
   */
  read: ReturnType<typeof prepareReadArm>;

  /**
   * A pose with its joints replaced.
   */
  posed: ReturnType<typeof preparePosedHumanArmClearance>;

  /**
   * Its room in a pose.
   */
  roomed: ReturnType<typeof prepareHumanArmRoom>;

  /**
   * Obstacle selector for base-pose clearance checks.
   */
  obstacles: ReturnType<typeof prepareHumanArmObstacles>;

  /**
   * Forearm overshoot reader with no external obstacles.
   */
  overshoot: ReturnType<typeof prepareHumanArmOvershoot>;

  /**
   * Tangle reader for this arm.
   */
  tangle: ReturnType<typeof autoMovieMotionHumanAuditTanglePrepareArm>;
}

/**
 * Decide whether the base pose (`a = 0`) exceeds `HUMAN_ARM_SWING_TOLERANCE`
 * without constructing `roomed(pose, ...)` or framing far-away obstacle hulls.
 */
function basePoseNeedsRoom(
  side: ISwungArm,
  { bones, placed }: IPrepareHumanArmRoomRead,
  baseline: Baseline,
): boolean {
  const segBase: number = baseline.segments;
  const segments: number =
    side.tangle(
      bones,
      placed,
      (degrees: number): boolean => degrees - segBase > HUMAN_ARM_SWING_TOLERANCE,
    ) - segBase;
  if (segments > HUMAN_ARM_SWING_TOLERANCE) return true;

  const elbow: IAutoMovieVector3 = bones[side.elbowIndex]!.worldPosition;
  const wrist: IAutoMovieVector3 = bones[side.wristIndex]!.worldPosition;
  const allObstacles: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
    side.obstacles(bones, placed);
  const nearSegments: IAutoMovieMotionHumanColliders.IPlaced[] =
    filterNearObstacles(
      allObstacles,
      elbow,
      wrist,
      side.forearmRadius,
      side.otherUpper,
      side.otherLower,
    );
  const forearm: number =
    side.overshoot(nearSegments)(elbow, wrist) - baseline.forearm;
  return forearm > HUMAN_ARM_SWING_TOLERANCE;
}

/**
 * Keep only obstacle shapes whose bounding sphere can reach within
 * `forearmRadius + NEAR_FOREARM_MARGIN` of the forearm axis, while preserving
 * the exact `chest` and opposite-arm presence metadata `prepareHumanArmOvershootRoom` reads.
 */
function filterNearObstacles(
  all: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  elbow: IAutoMovieVector3,
  wrist: IAutoMovieVector3,
  forearmRadius: number,
  otherUpper: AutoMovieHumanoidBone,
  otherLower: AutoMovieHumanoidBone,
): IAutoMovieMotionHumanColliders.IPlaced[] {
  const ex: number = wrist.x - elbow.x;
  const ey: number = wrist.y - elbow.y;
  const ez: number = wrist.z - elbow.z;
  const segLenSq: number = ex * ex + ey * ey + ez * ez;
  const threshold: number = forearmRadius + NEAR_FOREARM_MARGIN;

  let upperChest: IAutoMovieMotionHumanColliders.IPlaced | undefined;
  let lowerChest: IAutoMovieMotionHumanColliders.IPlaced | undefined;
  let otherArm: IAutoMovieMotionHumanColliders.IPlaced | undefined;
  let keptChest: boolean = false;
  let keptOtherArm: boolean = false;
  const out: IAutoMovieMotionHumanColliders.IPlaced[] = [];

  for (let i: number = 0; i < all.length; ++i) {
    const segment: IAutoMovieMotionHumanColliders.IPlaced = all[i]!;
    const bone: AutoMovieHumanoidBone = segment.bone;
    if (bone === "upperChest" && upperChest === undefined) upperChest = segment;
    else if (bone === "chest" && lowerChest === undefined) lowerChest = segment;
    else if (
      (bone === otherUpper || bone === otherLower) &&
      otherArm === undefined
    )
      otherArm = segment;

    const prepared: IHumanAuditPreparedShapes = prepareMotionHumanAuditShapes(
      segment.shapes,
    );
    const balls: readonly IHumanAuditProbeBall[] = prepared.balls;
    const pose: IAutoMovieRigidTransform = segment.pose;
    const pos: IAutoMovieVector3 = pose.position;
    const q: IAutoMovieQuaternion = pose.rotation;
    const qx: number = q.x;
    const qy: number = q.y;
    const qz: number = q.z;
    const qw: number = q.w;
    let keptShapes: IAutoMoviePhysicalShape[] | undefined;
    let allKept: boolean = true;
    const shapeCount: number = segment.shapes.length;
    for (let s: number = 0; s < shapeCount; ++s) {
      const shape: IAutoMoviePhysicalShape = segment.shapes[s]!;
      let near: boolean = shape.kind !== "hull";
      if (!near) {
        const ball: IHumanAuditProbeBall = balls[s]!;
        const c: IAutoMovieVector3 = ball.centre;
        const tx: number = 2 * (qy * c.z - qz * c.y);
        const ty: number = 2 * (qz * c.x - qx * c.z);
        const tz: number = 2 * (qx * c.y - qy * c.x);
        const rx: number = c.x + qw * tx + (qy * tz - qz * ty);
        const ry: number = c.y + qw * ty + (qz * tx - qx * tz);
        const rz: number = c.z + qw * tz + (qx * ty - qy * tx);
        let cx: number;
        let cy: number;
        let cz: number;
        if (
          Math.abs(rx) < Infinity &&
          Math.abs(ry) < Infinity &&
          Math.abs(rz) < Infinity
        ) {
          cx = pos.x + rx;
          cy = pos.y + ry;
          cz = pos.z + rz;
        } else {
          const rot: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
            q,
            c,
          );
          cx = pos.x + rot.x;
          cy = pos.y + rot.y;
          cz = pos.z + rot.z;
        }
        const t: number =
          segLenSq > 0
            ? Math.min(
                1,
                Math.max(
                  0,
                  ((cx - elbow.x) * ex +
                    (cy - elbow.y) * ey +
                    (cz - elbow.z) * ez) /
                    segLenSq,
                ),
              )
            : 0;
        const dist: number = Math.hypot(
          cx - (elbow.x + ex * t),
          cy - (elbow.y + ey * t),
          cz - (elbow.z + ez * t),
        );
        near = dist - ball.radius <= threshold;
      }
      if (near) {
        if (!allKept) keptShapes!.push(shape);
      } else {
        if (allKept) {
          allKept = false;
          keptShapes = [];
          for (let prev: number = 0; prev < s; ++prev)
            keptShapes.push(segment.shapes[prev]!);
        }
      }
    }
    if (allKept && shapeCount > 0) {
      out.push(segment);
      if (segment === upperChest || (upperChest === undefined && segment === lowerChest))
        keptChest = true;
      if (bone === otherUpper || bone === otherLower) keptOtherArm = true;
    } else if (keptShapes !== undefined && keptShapes.length > 0) {
      out.push({ bone, pose, shapes: keptShapes });
      if (segment === upperChest || (upperChest === undefined && segment === lowerChest))
        keptChest = true;
      if (bone === otherUpper || bone === otherLower) keptOtherArm = true;
    }
  }
  const chest: IAutoMovieMotionHumanColliders.IPlaced | undefined =
    upperChest ?? lowerChest;
  if (chest !== undefined && !keptChest)
    out.push({ bone: chest.bone, pose: chest.pose, shapes: [] });
  if (otherArm !== undefined && !keptOtherArm)
    out.push({ bone: otherArm.bone, pose: otherArm.pose, shapes: [] });
  return out;
}

/**
 * Verify the nearest prepared bracket in the live displayed pose.
 */
function hintedAngle(
  short: (degrees: number) => boolean,
  hint: number | undefined,
  precision: number,
  span: number,
): number {
  if (hint !== undefined && hint > 0) {
    const unit: number = span / 2 ** Math.max(0, Math.ceil(Math.log2(span / precision)));
    const high: number = Math.min(
      span,
      Math.max(unit, Math.round(hint / unit) * unit),
    );
    if (!short(high) && short(high - unit)) return high;
  }
  return AutoMovieEngineMath.bracketedBisection(short, 0, span, precision);
}

/**
 * Follow the original finite-angle bisection until its certified clear upper
 * endpoint cannot increase the stride maximum. Every remaining candidate lies
 * below that endpoint, including for a nonmonotone room.
 */
function winningAngle(
  short: (angle: number) => boolean,
  wins: (angle: number) => boolean,
  precision: number,
  span: number,
): number {
  if (precision <= 0)
    return AutoMovieEngineMath.bracketedBisection(short, 0, span, precision);
  let lo: number = 0;
  let hi: number = span;
  while (hi - lo > precision && wins(hi)) {
    const middle: number = (lo + hi) / 2;
    if (middle <= lo || middle >= hi) break;
    if (short(middle)) lo = middle;
    else hi = middle;
  }
  return hi;
}

/**
 * An arm's room in the body's quiet stance, degrees.
 */
function stance(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  { bones, placed }: IPrepareHumanArmRoomRead,
): IAutoMovieMotionHumanArmClearance.IBaseline {
  const left: boolean = side === "left";
  const lower: number =
    AutoMovieEngineBoneIndex[left ? "leftLowerArm" : "rightLowerArm"];
  const hand: number =
    AutoMovieEngineBoneIndex[left ? "leftHand" : "rightHand"];
  return {
    forearm: prepareHumanArmOvershoot(body, side, [], false)(
      prepareHumanArmObstacles(body, [left ? "right" : "left"])(
        bones,
        placed,
      ),
    )(bones[lower]!.worldPosition, bones[hand]!.worldPosition),
    segments: autoMovieMotionHumanAuditTanglePrepareArm(body, side)(
      bones,
      placed,
    ),
  };
}

/**
 * An arm's joint angles in a pose, its first matching records.
 */
function prepareReadArm(
  side: AutoMovieHumanSide,
): (pose: IAutoMoviePose) => IAutoMovieMotionHumanArmClearance.IArm {
  const left: boolean = side === "left";
  const upperName: AutoMovieHumanoidBone = left
    ? "leftUpperArm"
    : "rightUpperArm";
  const lowerName: AutoMovieHumanoidBone = left
    ? "leftLowerArm"
    : "rightLowerArm";
  const handName: AutoMovieHumanoidBone = left ? "leftHand" : "rightHand";
  return (pose: IAutoMoviePose): IAutoMovieMotionHumanArmClearance.IArm => {
    let upper: IAutoMovieJointPose | undefined;
    let lower: IAutoMovieJointPose | undefined;
    let hand: IAutoMovieJointPose | undefined;
    const joints: readonly IAutoMovieJointPose[] = pose.joints;
    for (let i: number = 0; i < joints.length; ++i) {
      const joint: IAutoMovieJointPose = joints[i]!;
      const bone: AutoMovieHumanoidBone = joint.bone;
      if (bone === upperName && upper === undefined) upper = joint;
      else if (bone === lowerName && lower === undefined) lower = joint;
      else if (bone === handName && hand === undefined) hand = joint;
      if (upper !== undefined && lower !== undefined && hand !== undefined)
        break;
    }
    return {
      upper: [upper?.flexion ?? 0, upper?.abduction ?? 0, upper?.twist ?? 0],
      lower: [lower?.flexion ?? 0, lower?.abduction ?? 0, lower?.twist ?? 0],
      hand: [hand?.flexion ?? 0, hand?.abduction ?? 0, hand?.twist ?? 0],
    };
  };
}
