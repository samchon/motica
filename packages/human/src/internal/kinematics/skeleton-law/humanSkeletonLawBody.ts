import { AutoMovieEngineCurveMath64 } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanFootBones,
  IAutoMovieHumanHandBones,
  IAutoMovieHumanLimbRest,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkLandmarksAxisAt } from "../../trunk/trunk-landmarks/humanTrunkLandmarksAxisAt";
import { humanLimbRestCreate } from "../limb-rest/humanLimbRestCreate";

/**
 * Place only body-owned bones from public limb inputs and the common neck
 * datum.
 *
 * @evidence contracts/common.md#principled-implementation Uses the identical body placement rules as define, with a shared neck datum instead of a completed head or eye source.
 * @evidence contracts/common.md#clear-and-simple-design The common builder owns all body arithmetic; full define separately adds actual head-owned neck/atlas/head/jaw/eye bones.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No fake head/eyes, source readback, nominal zero joint, changed rest frame or copied pose replaces a dependency.
 * @evidence contracts/common.md#meaningful-documentation The result is the body-owned subset, not a completed whole-person skeleton or binding.
 * @evidence contracts/performance.md#efficient-algorithms Executes fixed-size anatomical vector work without head, curve, loft or mesh preparation.
 * @evidence contracts/performance.md#reuse-equivalent-work Both production and scoped originals use the same body builder and actual hand records.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns caller-owned body bone/hand records and retains no parent source or global state.
 */
export function humanSkeletonLawBody(
  root: Pick<IAutoMovieHumanBodyCalibration, "stature" | "diagnostics">,
  inputs: IAutoMovieHumanSkeletonLaw.IAdmittedBodyInputs,
): IAutoMovieResult.ISuccess<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError>;
export function humanSkeletonLawBody(
  root: Pick<IAutoMovieHumanBodyCalibration, "stature" | "diagnostics">,
  inputs: IAutoMovieHumanSkeletonLaw.IBodyInputs,
): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null>;
export function humanSkeletonLawBody(
  root: Pick<IAutoMovieHumanBodyCalibration, "stature" | "diagnostics">,
  inputs: IAutoMovieHumanSkeletonLaw.IBodyInputs,
): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null> {
  return build(root, inputs);
}

/**
 * The shared body arithmetic; head and eye records are an explicit later
 * completion.
 */
function build(
  root: Pick<IAutoMovieHumanBodyCalibration, "stature" | "diagnostics">,
  inputs: IAutoMovieHumanSkeletonLaw.IBodyInputs,
): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null> {
  const S: number = root.stature;
  const bones: IAutoMovieHumanCalibrationBone[] = [];
  const hands: IAutoMovieHumanSkeletonLaw.IOutput["hands"] =
    {} as IAutoMovieHumanSkeletonLaw.IOutput["hands"];
  function add(
    bone: string,
    parent: string | null,
    position: AutoMovieVector3Tuple,
    toward: AutoMovieVector3Tuple,
    tip: AutoMovieVector3Tuple | null = null,
  ): void {
    bones.push({ bone, parent, position, toward, tip });
  }

  // Full bind publication consumes the same direct rest records as originals.
  const limbs: IAutoMovieHumanLimbRest.IOutput =
    inputs.limbs ??
    humanLimbRestCreate({
      stature: S,
      arms: inputs.arms,
      feet: inputs.feet,
      legs: inputs.legs,
      sex: inputs.sex,
      diagnostics: root.diagnostics ?? [],
      shoulder: () => ({ success: true, value: inputs.trunk }),
      hipForward: humanTrunkLandmarksAxisAt(
        inputs.trunk,
        inputs.trunk.crotch,
      )[0],
    });
  const legs: Record<"left" | "right", IAutoMovieHumanLimbRest.ILeg> = {
    left: limbs.leg("left"),
    right: limbs.leg("right"),
  };

  // Trunk column: hip centres, de Leva trunk boundaries, neck base.
  const hipY: number = HIP * S;
  const pelvis: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.mix(
    legs.left.hip,
    legs.right.hip,
    0.5,
  );
  const span: number = CERVICALE * S;

  // The trunk's generating sagittal definition owns the column's axis.
  function spineAt(y: number): AutoMovieVector3Tuple {
    return humanTrunkLandmarksAxisAt(inputs.trunk, y);
  }
  const lumbar: AutoMovieVector3Tuple = spineAt(hipY + OMPHALION * span);
  const thoracic: AutoMovieVector3Tuple = spineAt(hipY + XIPHION * span);

  const neckBase: AutoMovieVector3Tuple = inputs.neckBase;
  const neckRadius: number = inputs.neckRadius;
  add("hips", null, pelvis, lumbar);
  add("spine", "hips", lumbar, thoracic);
  add("chest", "spine", thoracic, neckBase);

  for (const side of ["left", "right"] as const) {
    const s: 1 | -1 = side === "left" ? 1 : -1;
    const placed = limbs.arm(side);
    if (!placed.success) return placed;
    const arm = placed.value;
    const hand: IAutoMovieHumanHandBones.IOutput = arm.hand;
    hands[side] = hand;
    const elbow: AutoMovieVector3Tuple = arm.bones.elbow;
    const wrist: AutoMovieVector3Tuple = arm.bones.wrist;
    const glenohumeral: AutoMovieVector3Tuple = arm.bones.shoulder;
    const sternoclavicular: AutoMovieVector3Tuple = [
      spineAt(glenohumeral[1])[0],
      glenohumeral[1],
      s * neckRadius * 0.5,
    ];
    const middle: AutoMovieVector3Tuple[] = hand.fingers.Middle.centres;
    add(`${side}Shoulder`, "chest", sternoclavicular, glenohumeral);
    add(`${side}Scapula`, `${side}Shoulder`, glenohumeral, elbow);
    add(`${side}UpperArm`, `${side}Scapula`, glenohumeral, elbow);
    add(`${side}LowerArm`, `${side}UpperArm`, elbow, wrist);
    add(`${side}Hand`, `${side}LowerArm`, wrist, middle[0]!);

    // Thumb: the carpometacarpal and metacarpophalangeal joints the hand's
    // anatomy places, the IP at its proximal phalanx's measured share.
    const [cmc, mcp, ip, thumbTip]: AutoMovieVector3Tuple[] =
      hand.thumb.centres;
    add(`${side}ThumbMetacarpal`, `${side}Hand`, cmc!, mcp!);
    add(`${side}ThumbProximal`, `${side}ThumbMetacarpal`, mcp!, ip!);
    add(
      `${side}ThumbDistal`,
      `${side}ThumbProximal`,
      ip!,
      thumbTip!,
      thumbTip!,
    );
    for (const name of ["Index", "Middle", "Ring", "Little"] as const) {
      const [mcp_, pip, dip, tip]: AutoMovieVector3Tuple[] =
        hand.fingers[name].centres;
      add(`${side}${name}Proximal`, `${side}Hand`, mcp_!, pip!);
      add(`${side}${name}Intermediate`, `${side}${name}Proximal`, pip!, dip!);
      add(
        `${side}${name}Distal`,
        `${side}${name}Intermediate`,
        dip!,
        tip!,
        tip!,
      );
    }

    // Leg, foot and the five toes, the foot moved under the stance.
    const own: IAutoMovieHumanLimbRest.ILeg = legs[side];
    function moved(p: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
      return [p[0] + own.shift[0], p[1], p[2] + own.shift[1]];
    }

    // The foot's own centres: the metatarsal heads and each toe's joints.
    const centres: IAutoMovieHumanFootBones.IBones = own.foot;
    const toes: AutoMovieVector3Tuple[][] = centres.toes.map(
      (t: AutoMovieVector3Tuple[]): AutoMovieVector3Tuple[] => t.map(moved),
    );
    const ball: AutoMovieVector3Tuple = moved(centres.ball);
    const midfoot: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.mix(
      own.ankle,
      ball,
      0.4,
    );
    add(`${side}UpperLeg`, "hips", own.hip, own.knee);
    add(`${side}LowerLeg`, `${side}UpperLeg`, own.knee, own.ankle);
    add(`${side}Foot`, `${side}LowerLeg`, own.ankle, ball);
    add(`${side}Subtalar`, `${side}Foot`, own.ankle, midfoot);
    add(`${side}Midfoot`, `${side}Subtalar`, midfoot, ball);
    toes.forEach((t: AutoMovieVector3Tuple[], i: number): void => {
      if (i === 0) {
        add(`${side}HalluxProximal`, `${side}Midfoot`, t[0]!, t[1]!);
        add(
          `${side}HalluxDistal`,
          `${side}HalluxProximal`,
          t[1]!,
          t[2]!,
          t[2]!,
        );
        return;
      }
      const n: string = `${side}Toe${i + 1}`;
      add(`${n}Proximal`, `${side}Midfoot`, t[0]!, t[1]!);
      add(`${n}Intermediate`, `${n}Proximal`, t[1]!, t[2]!);
      add(`${n}Distal`, `${n}Intermediate`, t[2]!, t[3]!, t[3]!);
    });
  }
  return { success: true, value: { bones, hands } };
}

/**
 * ANSUR II joint-centre stature fractions, sexes averaged
 * (`docs/anatomy/skeleton.md`): the hip, for the trunk column. The leg's own
 * joints come from `AutoMovieHumanLegBones`, which holds the knee's fraction.
 */
const HIP: number = 0.518;

/**
 * Mid-hip to cervicale as a fraction of stature, and de Leva's omphalion and
 * xiphion fractions of it.
 */
const CERVICALE: number = 0.3425;

const OMPHALION: number = 0.245;

const XIPHION: number = 0.617;
