import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareLiveHumanLegGoal as prepareHumanLegGoal } from "../pool-transitions/prepareLiveHumanLegGoal";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { prepareHumanTrunkPoseIncline } from "../trunk-pose/prepareHumanTrunkPoseIncline";
import { prepareHumanTrunkPosePelvisLimit } from "../trunk-pose/prepareHumanTrunkPosePelvisLimit";
import type { IPlacedSprintStartBlocks } from "./IPlacedSprintStartBlocks";
import type { ISprintSetBridge } from "./ISprintSetBridge";
import type { ISprintSetChain } from "./ISprintSetChain";
import type { ISprintSetChainPoint } from "./ISprintSetChainPoint";
import type { ISprintSetFit } from "./ISprintSetFit";
import type { ISprintSetPosedAtTilt } from "./ISprintSetPosedAtTilt";
import type { ISprintSetSolved } from "./ISprintSetSolved";
import type { ISprintSetStance } from "./ISprintSetStance";
import { SPRINT_ARM_REACH_SHARE } from "./SPRINT_ARM_REACH_SHARE";
import { SPRINT_FRONT_BLOCK_ANGLE } from "./SPRINT_FRONT_BLOCK_ANGLE";
import { SPRINT_FRONT_BLOCK_DISTANCE } from "./SPRINT_FRONT_BLOCK_DISTANCE";
import { SPRINT_FRONT_HIP_RANGE } from "./SPRINT_FRONT_HIP_RANGE";
import { SPRINT_FRONT_KNEE } from "./SPRINT_FRONT_KNEE";
import { SPRINT_FRONT_SD } from "./SPRINT_FRONT_SD";
import { SPRINT_REAR_BLOCK_ANGLE } from "./SPRINT_REAR_BLOCK_ANGLE";
import { SPRINT_REAR_KNEE_RANGE } from "./SPRINT_REAR_KNEE_RANGE";
import { SPRINT_START_CENTRE_OF_MASS_OFFSET } from "./SPRINT_START_CENTRE_OF_MASS_OFFSET";
import type { SprintSetContext } from "./SprintSetContext";
import type { SprintSetSex } from "./SprintSetSex";
import { prepareReadSprintSetFit } from "./prepareReadSprintSetFit";
import { prepareScaledSprintBlockFoot } from "./prepareScaledSprintBlockFoot";
import { prepareSprintSetFrame } from "./prepareSprintSetFrame";
import { readSprintRearAnkle } from "./readSprintRearAnkle";
import { sprintStartSetChain } from "./sprintStartSetChain";
import { sprintStartSetFit } from "./sprintStartSetFit";
import { sprintStartSetHands } from "./sprintStartSetHands";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Fit the hips, legs and hand support of the sprint set.
 *
 * The set position's hips, pitch and feet for a body in front of a line.
 * Parameter context: The body and the entry, whose feet place the set's frame
 * (`sprintStartSetHands.frame`).
 * Parameter entry: The standing posture; the line is a foot's length ahead of its
 * stand's floor point.
 * Parameter front: The front foot.
 * Parameter sex: The measured centre-of-mass stratum.
 * Parameter placedFeet: Both feet on a placed block's plates (`sprintStartBlocks`),
 * held in all three axes; the fit then keeps the front knee within its
 * measured spread (SPRINT_FRONT_SD) and the rear knee and hip within theirs, and the
 * centre follows from the plates instead of its measured setting, or refuses.
 * Absent places the body-scaled blocks, the rear one from the rear knee's
 * measured mean.
 * Returns: The hips' world point, the trunk's pitch, each palm's frame raised
 * over its bridge and each foot's placement on its block, all as fitted.
 */
export function sprintStartSet(
  context: Pick<IAutoMovieMotionHumanActionContext, SprintSetContext>,
  entry: IAutoMovieMotionHumanPosture,
  front: AutoMovieHumanSide,
  sex: SprintSetSex,
  placedFeet?: IPlacedSprintStartBlocks["feet"],
): IAutoMovieResult<ISprintSetFit, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const trunkBones: readonly AutoMovieHumanoidBone[] = [
    "leftUpperArm",
    "rightUpperArm",
    "hips",
    "leftUpperLeg",
    "rightUpperLeg",
  ];
  const read: ReturnType<typeof prepareReadSprintSetFit> =
    prepareReadSprintSetFit(body);
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const frame: IAutoMovieMotionHumanFrame = prepareSprintSetFrame(
    body,
    context.entry.feet,
    entry.yaw,
  );
  const forward: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.yaw,
  })({ x: 0, y: 0, z: 1 });
  const world: ReturnType<typeof prepareHumanFramePoint> = prepareHumanFramePoint(
    frame,
  );
  // The hands on the bridge of the thumb and index finger at the line
  // (`sprintStartSetHands`); the shoulders stand the arms' reach from the
  // seed's wrists.
  const bridges: Record<AutoMovieHumanSide, ISprintSetBridge> = {
    left: sprintStartSetHands(body, world, "left"),
    right: sprintStartSetHands(body, world, "right"),
  };
  const wrist: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: bridges.left.wrist,
    right: bridges.right.wrist,
  };
  const wrists: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    wrist.left,
    wrist.right,
  )(0.5);
  const arm: number = SPRINT_ARM_REACH_SHARE * (m.upperArm + m.forearm);

  // A world point in the run's vertical plane: along the heading from the
  // frame's origin, and up.
  function plane(p: IAutoMovieVector3): ISprintSetChainPoint {
    return {
      u: AutoMovieEngineVector3.dot(
        { x: p.x - frame.origin.x, y: 0, z: p.z - frame.origin.z },
        forward,
      ),
      v: p.y,
    };
  }

  // The front foot in its block, the ball on the floor and the sole on
  // the block's face, its ball behind the line by the anthropometry-driven
  // setting's share of the leg's length (`FRONT_DISTANCE`).
  const rear: AutoMovieHumanSide = front === "left" ? "right" : "left";
  const leg: number = m.thigh + m.shank;
  const ahead: IAutoMovieMotionHumanFoot.IPlacement =
    placedFeet?.[front] ??
    prepareScaledSprintBlockFoot(
      body,
      entry.yaw,
      world,
      front,
      SPRINT_FRONT_BLOCK_ANGLE,
    )(SPRINT_FRONT_BLOCK_DISTANCE * leg);

  // The sagittal chain from that ankle to the wrists at the measured front
  // knee and hip angles on a trunk of `trunk` metres, and the rear foot in
  // its block where the rear leg from the chain's hip has the rear knee's
  // measured mean (`sprintStartSetChain`, `rear`).
  const rearAt: ReturnType<typeof prepareScaledSprintBlockFoot> | undefined =
    placedFeet === undefined
      ? prepareScaledSprintBlockFoot(
          body,
          entry.yaw,
          world,
          rear,
          SPRINT_REAR_BLOCK_ANGLE,
        )
      : undefined;
  const onLine: ISprintSetChainPoint | undefined =
    rearAt === undefined ? undefined : plane(rearAt(0).ankle);
  const ankle: ISprintSetChainPoint = plane(ahead.ankle);
  const wristPlane: ISprintSetChainPoint = plane(wrists);
  function solve(trunk: number): IAutoMovieResult<ISprintSetSolved, IAutoMovieMotionError, null> {
    const chain: ISprintSetChain | undefined = sprintStartSetChain({
      ankle,
      wrist: wristPlane,
      thigh: m.thigh,
      shank: m.shank,
      trunk,
      arm,
      knee: SPRINT_FRONT_KNEE,
      hip: (SPRINT_FRONT_HIP_RANGE[0] + SPRINT_FRONT_HIP_RANGE[1]) / 2,
    });
    // Placed plates fix both feet; the rear knee's range is then the
    // whole-body fit's to meet or refuse.
    if (chain !== undefined && placedFeet !== undefined)
      return { success: true, value: { chain, feet: placedFeet } };
    const u: number | undefined =
      chain === undefined || onLine === undefined
        ? undefined
        : readSprintRearAnkle(
            chain.hip,
            onLine,
            m.thigh,
            m.shank,
            (SPRINT_REAR_KNEE_RANGE[0] + SPRINT_REAR_KNEE_RANGE[1]) / 2,
          );
    if (
      chain === undefined ||
      rearAt === undefined ||
      onLine === undefined ||
      u === undefined
    )
      return refuseHumanMotion({
        kind: "reach",
        axis: "set",
        value: arm,
        reason: `no set of the front knee at ${SPRINT_FRONT_KNEE} degrees and the front hip at ${(SPRINT_FRONT_HIP_RANGE[0] + SPRINT_FRONT_HIP_RANGE[1]) / 2} brings the shoulders the arms' reach from the hands with the rear leg on its block`,
        fix: "use a body whose arms reach the line from the front block",
      }, context.offset);
    const behind: IAutoMovieMotionHumanFoot.IPlacement = rearAt(onLine.u - u);
    return { success: true, value: {
      chain,
      feet:
        front === "left"
          ? { left: ahead, right: behind }
          : { left: behind, right: ahead },
    } };
  }

  // The trunk inclined by a total tilt shared by the lumbopelvic rhythm,
  // the pelvis taking no more than the planted legs' hip range leaves it
  // and the spine the rest (`humanTrunkPoseIncline`), its root placed so the
  // shoulders stand at `shoulders`.
  const incline: ReturnType<typeof prepareHumanTrunkPoseIncline> = prepareHumanTrunkPoseIncline();
  const pelvisLimit: ReturnType<typeof prepareHumanTrunkPosePelvisLimit> = prepareHumanTrunkPosePelvisLimit(
    body,
  );
  const bonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    trunkBones,
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(
    body,
  );
  function posed(
    q: number,
    shoulders: IAutoMovieVector3,
    feet: ISprintSetSolved["feet"],
  ): ISprintSetStance {
    function at(limit: number): ISprintSetStance {
      const tilt: ISprintSetPosedAtTilt = incline(entry.joints, q, limit);
      const turned: IAutoMovieMotionHumanPosture = {
        ...entry,
        root: { x: 0, y: 0, z: 0 },
        pitch: tilt.pitch,
        roll: 0,
        joints: tilt.joints,
        // The trunk alone is read: the limbs' goals move no joint of it.
        limbs: {},
      };
      const bones: IAutoMovieResolvedBones = bonesOf(resolve(turned).pose);
      function mid(
        a: AutoMovieHumanoidBone,
        b: AutoMovieHumanoidBone,
      ): IAutoMovieVector3 {
        return AutoMovieEngineVector3.prepareLerp(
          bones[AutoMovieEngineBoneIndex[a]]!.worldPosition,
          bones[AutoMovieEngineBoneIndex[b]]!.worldPosition,
        )(0.5);
      }
      const root: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        shoulders,
        mid("leftUpperArm", "rightUpperArm"),
      );
      return {
        pitch: tilt.pitch,
        joints: tilt.joints,
        hips: AutoMovieEngineVector3.add(
          root,
          bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
        ),
        pelvis: AutoMovieEngineVector3.add(
          root,
          mid("leftUpperLeg", "rightUpperLeg"),
        ),
        root,
      };
    }
    const free: ISprintSetStance = at(Infinity);
    return at(
      pelvisLimit(
        AutoMovieEngineVector3.subtract(
          free.hips,
          body.rest[AutoMovieEngineBoneIndex.hips]!,
        ),
        entry.yaw,
        { left: feet.left.ankle, right: feet.right.ankle },
      ),
    );
  }

  // The trunk's total tilt from the vertical along a hip-to-shoulders
  // direction, and the chain's shoulders in the world.
  function tilt(
    from: ISprintSetChainPoint,
    to: ISprintSetChainPoint,
  ): number {
    return 90 + (Math.atan2(from.v - to.v, to.u - from.u) * 180) / Math.PI;
  }
  function placed(chain: ISprintSetChain): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      { ...wrists, y: chain.shoulders.v },
      AutoMovieEngineVector3.scale(forward, chain.shoulders.u - wristPlane.u),
    );
  }

  // The chain on the rest trunk first. The posed trunk bends along the
  // spine, so its hip-to-shoulders length and direction at that tilt are
  // read back once, the chain set again on that length and the tilt turned
  // by the direction's difference: the fit starts at the measured set.
  const rested: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.prepareLerp(
      body.rest[AutoMovieEngineBoneIndex.leftUpperArm]!,
      body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!,
    )(0.5),
    AutoMovieEngineVector3.prepareLerp(
      body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!,
      body.rest[AutoMovieEngineBoneIndex.rightUpperLeg]!,
    )(0.5),
  );
  const first: ReturnType<typeof solve> = solve(Math.hypot(rested.y, rested.z));
  if (!first.success) return first;
  const chain: ISprintSetChain = first.value.chain;
  let q: number = tilt(chain.hip, chain.shoulders);
  const initial: IAutoMovieVector3 = placed(chain);
  const shoulders: ISprintSetChainPoint = plane(initial);
  const pelvis: ISprintSetChainPoint = plane(
    posed(q, initial, first.value.feet).pelvis,
  );
  const bent: number = tilt(pelvis, shoulders);
  const readjusted: ReturnType<typeof solve> = solve(Math.hypot(shoulders.u - pelvis.u, shoulders.v - pelvis.v));
  if (!readjusted.success) return readjusted;
  const set: ISprintSetSolved = readjusted.value;
  q += tilt(set.chain.hip, set.chain.shoulders) - bent;
  const feet: ISprintSetSolved["feet"] = set.feet;
  const seed: ISprintSetStance = posed(q, placed(set.chain), feet);
  const posture: IAutoMovieMotionHumanPosture = {
    ...entry,
    root: seed.root,
    pitch: seed.pitch,
    roll: 0,
    joints: seed.joints,
    limbs: {},
  };
  const limbs: IAutoMovieMotionHumanPosture["limbs"] = {
    leftLeg: prepareHumanLegGoal(body, "left")(posture, feet.left, true),
    rightLeg: prepareHumanLegGoal(body, "right")(posture, feet.right, true),
    leftArm: {
      point: wrist.left,
      bend: AutoMovieMotionHumanBend.prepareHang(body, "left")(posture),
    },
    rightArm: {
      point: wrist.right,
      bend: AutoMovieMotionHumanBend.prepareHang(body, "right")(posture),
    },
  };
  const posedSeed: IAutoMoviePose = resolve({ ...posture, limbs }).pose;
  const solved: ReturnType<typeof sprintStartSetFit> = sprintStartSetFit({
    body,
    posture,
    seed: posedSeed,
    feet,
    placed: placedFeet !== undefined,
    bridges: { left: bridges.left.targets, right: bridges.right.targets },
    front,
    // Placed plates fix the foot, so the front knee takes the measured
    // spread, 90 +/- 8 (Cavedon et al. 2019), not its mean.
    knee:
      placedFeet === undefined
        ? { type: "exact", value: SPRINT_FRONT_KNEE }
        : {
            type: "range",
            minimum: SPRINT_FRONT_KNEE - SPRINT_FRONT_SD,
            maximum: SPRINT_FRONT_KNEE + SPRINT_FRONT_SD,
          },
    rear: {
      type: "range",
      minimum: SPRINT_REAR_KNEE_RANGE[0],
      maximum: SPRINT_REAR_KNEE_RANGE[1],
    },
    hip: {
      type: "range",
      minimum: SPRINT_FRONT_HIP_RANGE[0],
      maximum: SPRINT_FRONT_HIP_RANGE[1],
    },
    // The measured centre belongs to the anthropometric block setting;
    // on placed plates it follows from where the plates stand.
    centre:
      placedFeet === undefined
        ? {
            point: world({
              x: 0,
              y: 0,
              z: m.footLength - SPRINT_START_CENTRE_OF_MASS_OFFSET[sex],
            }),
            axes: [{ type: "direction", direction: forward }],
          }
        : undefined,
  }, context.offset);
  return solved.success ? { ...solved, value: read(solved.value.posture) } : solved;
}
