import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieHumanoidSocket,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { humanDigitForward } from "../hand-frame/humanDigitForward";
import type { HumanSideLabel } from "../hand-kinematics/HumanSideLabel";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import type { IHumanHandTipShaped } from "./IHumanHandTipShaped";
import { prepareHumanHandTipPad } from "./prepareHumanHandTipPad";

/**
 * A digit's tip or pad frame from the wrist under a hand shape with its
 * fingers curled by a further flexion, in the hand's rest frame, by forward
 * kinematics of that hand alone: the frame a touch lays on its region when
 * its kind curls the fingers (`AutoMovieMotionHumanTouchForm`), as the hand
 * is displayed. A scratch's 30 degrees draw the index tip 76 mm back from
 * where it lies flat and turn its pad 90 degrees.
 * @param body The body.
 * @param side The hand.
 * @param form The hand shape.
 * @param surface The digit surface; the index fingertip when omitted.
 * @returns The reader of the frame, its point measured from the wrist joint, at
 * the extra flexion of the fingers over the shape, degrees; the thumb keeps its
 * own.
 */
export function prepareHumanHandTip(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  form: IAutoMovieMotionHumanHand.Shape,
  surface: IAutoMovieMotionHumanHand.DigitSurface = "indexTip",
): (curl: number) => IAutoMovieMotionHumanHand.IFrame {
  const thumbs: Partial<
    Record<AutoMovieHumanoidBone, readonly [number, number, number]>
  > = HumanHandShape(side, form);
  const shaped: readonly IHumanHandTipShaped[] = Object.entries(thumbs).map(
    ([bone, a]): IHumanHandTipShaped => ({
      bone: bone as AutoMovieHumanoidBone,
      flexion: a![0],
      abduction: a![1],
      twist: a![2],
      curls: !bone.includes("Thumb"),
    }),
  );
  const skeleton: string = body.skeleton.id;
  const Side: HumanSideLabel = side === "left" ? "Left" : "Right";
  const region: IAutoMovieHumanoidSurfaces.IFrame =
    body.surfaces.regions[`${surface}${Side}` as AutoMovieHumanoidRegion];
  const forward: IAutoMovieVector3 = humanDigitForward(
    body.surfaces.sockets[`palm${Side}` as AutoMovieHumanoidSocket],
    surface,
  );
  const rides: number = AutoMovieEngineBoneIndex[region.bone];
  const wrist: number =
    side === "left"
      ? AutoMovieEngineBoneIndex.leftHand
      : AutoMovieEngineBoneIndex.rightHand;
  const place: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
  > =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      region,
    );
  const padOf: ReturnType<typeof prepareHumanHandTipPad> | undefined = surface.endsWith(
    "Pad",
  )
    ? prepareHumanHandTipPad(body, region.bone)
    : undefined;
  const posing: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  return (curl: number): IAutoMovieMotionHumanHand.IFrame => {
    const bones: IAutoMovieResolvedBones = posing({
      skeleton,
      root: null,
      joints: shaped.map(
        ({ bone, flexion, abduction, twist, curls }: IHumanHandTipShaped) => ({
          bone,
          flexion: flexion + (curls ? curl : 0),
          abduction,
          twist,
        }),
      ),
    });
    const placed: ReturnType<typeof place> = place(bones[rides]!);
  // A pad is where its digit bears on a surface it lies on: the point of
  // the digit's own collider farthest along the pad's outward normal, the
  // point a support facing the pad meets, read from the posed digit as the
  // colliders place it (`HumanColliders`), so the pad a goal lays on a
  // surface and the collider the floor and contact audits read are one
  // geometry. The surface table's point lies on the modelled skin, which a
  // digit's collider does not follow.
    const point: IAutoMovieVector3 =
    padOf === undefined ? placed.point : padOf(bones, placed);
    const hand: IAutoMovieResolvedBone = bones[wrist]!;
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      hand.worldRotation,
    );
    return {
      point: AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.subtract(point, hand.worldPosition),
      ),
      normal: AutoMovieEngineQuaternion.rotateVector(inverse, placed.normal),
      forward,
    };
  };
}
