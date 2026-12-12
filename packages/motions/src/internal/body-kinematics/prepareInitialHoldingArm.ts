import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineBoneNames,
  AutoMovieEnginePhysics,
  AutoMovieEngineSwingTwistBasis,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapePairContact,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { poseInitialHoldingArm } from "../human-contact-windows/poseInitialHoldingArm";
import type { IHeld } from "../human-contact-windows/prepare-initial-prop-holds/IHeld";
import { bindHumanGripFrame } from "../object-grips/bindHumanGripFrame";
import { placeHumanHeldProp } from "../object-grips/placeHumanHeldProp";
import { prepareOmitHumanLimbs } from "../limb-chain-placement/prepareOmitHumanLimbs";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { DOWN } from "../reference-frames/DOWN";
import { CLEAR } from "./prepare-initial-holding-arm/CLEAR";
import type { IPair } from "./prepare-initial-holding-arm/IPair";
import type { IReading } from "./prepare-initial-holding-arm/IReading";
import { STEPS } from "./prepare-initial-holding-arm/STEPS";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

/**
 * The upper arm of an arm that holds a prop from the film's start, its elbow
 * flexed by `elbow` and its forearm ahead: the stance's relaxed upper arm
 * (`stand.relaxed`), abducted as far as the forearm and the hand need to stand
 * clear of the rest of the body by their exact convex distance
 * (`AutoMovieEnginePhysics.prepareShapePairContact`), and no further. The relaxed
 * abduction clears a hanging arm's digits; flexed ahead, the forearm lies
 * across the waist instead (an m-average forearm 14.2 mm past its reference
 * in the spine), which the colliders' corner probes read as clear.
 *
 * Abduction turns the arm about the shoulder's front-to-back axis, so the
 * forearm's nearest point `p` moves at `ω × (p − c)` a radian, `c` the
 * shoulder and `ω` that axis turned outward; the distance gains that velocity
 * against the contact's normal. Each step is that closed form from one exact
 * reading (Newton's method on the signed distance), the next reading checks
 * it.
 * Parameter body: The body.
 * Parameter side: The holding arm.
 * Parameter elbow: The elbow's flexion, degrees.
 * Parameter paired: This hand's payload when the other hand carries a second prop.
 * Returns: The upper arm's clinical angles: flexion, abduction and twist.
 */
export function prepareInitialHoldingArm(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  elbow: number,
  paired?: IHeld,
): readonly [number, number, number] {
  const left: boolean = side === "left";
  const relaxed: readonly [number, number, number] = (left
    ? body.relaxed.leftUpperArm
    : body.relaxed.rightUpperArm) ?? [0, 0, 0];
  const shoulder: number = left
    ? AutoMovieEngineBoneIndex.leftUpperArm
    : AutoMovieEngineBoneIndex.rightUpperArm;
  const standing: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    { x: 0, y: 0, z: 0 },
    0,
  );
  const limbs: IAutoMovieMotionHumanPosture["limbs"] = prepareOmitHumanLimbs([
    left ? "leftArm" : "rightArm",
  ])(standing.limbs);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const poseOf: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const place: ReturnType<typeof prepareHumanColliderPlacement> =
    prepareHumanColliderPlacement(body);
  // Each bone's part: the forearm and the hand, another bone of the holding arm,
  // or the rest of the body.
  const lower: AutoMovieHumanoidBone = left ? "leftLowerArm" : "rightLowerArm";
  const hand: AutoMovieHumanoidBone = left ? "leftHand" : "rightHand";
  const own: RegExp = new RegExp(
    `^${side}(Shoulder$|UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)`,
  );
  const parts: readonly ("ahead" | "arm" | "rest")[] =
    AutoMovieEngineBoneNames.map(
      (bone: AutoMovieHumanoidBone): "ahead" | "arm" | "rest" =>
        bone === lower || bone === hand
          ? "ahead"
          : own.test(bone)
            ? "arm"
            : "rest",
    );
  // The forearm's and the hand's shapes against the rest of the body's, each
  // pair's exact distance prepared once, with the places of the two segments.
  const segments: readonly IAutoMovieMotionHumanColliders.ISegment[] =
    body.colliders.segments;
  const partOf = (
    segment: IAutoMovieMotionHumanColliders.ISegment,
  ): "ahead" | "arm" | "rest" =>
    parts[AutoMovieEngineBoneIndex[segment.bone as AutoMovieHumanoidBone]]!;
  const pairs: readonly IPair[] = segments.flatMap(
    (a: IAutoMovieMotionHumanColliders.ISegment, first: number): IPair[] =>
      partOf(a) !== "ahead"
        ? []
        : segments.flatMap(
            (b: IAutoMovieMotionHumanColliders.ISegment, second: number): IPair[] =>
              partOf(b) !== "rest"
                ? []
                : a.shapes.flatMap(
                    (sa: IAutoMovieMotionHumanColliders.ISegment["shapes"][number]): IPair[] =>
                      b.shapes.map(
                        (sb: IAutoMovieMotionHumanColliders.ISegment["shapes"][number]): IPair => ({
                          first,
                          second,
                          contact: AutoMovieEnginePhysics.prepareShapePairContact(
                            sa,
                            sb,
                          ),
                        }),
                      ),
                  ),
          ),
  );
  // With two occupied hands, keep each solid on its own side of the
  // sagittal plane. A support point gives the exact distance to that plane.
  const grip: ReturnType<typeof bindHumanGripFrame> | undefined =
    paired === undefined ? undefined : bindHumanGripFrame(body, paired);
  const supports: readonly ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSupport>[] =
    paired?.shapes.map(
      (shape: IAutoMoviePhysicalShape): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSupport> =>
        AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape),
    ) ?? [];
  function reading(abduction: number): IReading {
    const bones: IAutoMovieResolvedBones = poseOf(
      resolve({
        ...standing,
        joints: {
          ...standing.joints,
          ...poseInitialHoldingArm(
            side,
            [relaxed[0], abduction, relaxed[2]],
            elbow,
          ),
        },
        limbs,
      }).pose,
    );
    const placed: ReturnType<typeof place> = place(bones);
    let least: IAutoMoviePhysicalShapePairContact | undefined;
    for (const { first, second, contact: pair } of pairs) {
      const contact: IAutoMoviePhysicalShapePairContact = pair(
        placed[first]!.pose,
        placed[second]!.pose,
      );
      if (least === undefined || contact.distance < least.distance)
        least = contact;
    }
    const hips: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const pivot: IAutoMovieVector3 = bones[shoulder]!.worldPosition;
    if (paired !== undefined && grip !== undefined) {
      const frame: IAutoMovieRigidTransform = placeHumanHeldProp(
        grip.frame(bones),
        paired.offset,
      );
      const normal: IAutoMovieVector3 = {
        x: Math.sign(hips.x - pivot.x),
        y: 0,
        z: 0,
      };
      for (const support of supports) {
        const pointA: IAutoMovieVector3 = support(frame, normal);
        const distance: number = normal.x * (hips.x - pointA.x);
        if (least === undefined || distance < least.distance)
          least = {
            distance,
            normal,
            pointA,
            pointB: { ...pointA, x: hips.x },
          };
      }
    }
    return { contact: least!, shoulder: pivot, hips };
  }

  // Every abduction kept is one a reading confirmed, or the last step's when
  // the steps run out.
  let abduction: number = relaxed[1];
  for (let step: number = 0; step <= STEPS; ++step) {
    const read: IReading = reading(abduction);
    if (read.contact.distance >= 0 || step === STEPS) break;
    // The shoulder's front-to-back axis turned so that it carries the hanging
    // arm outward, away from the body's midline.
    const outward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: read.shoulder.x - read.hips.x,
      y: 0,
      z: read.shoulder.z - read.hips.z,
    });
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(DOWN, outward);
    // The distance the abduction gains a radian: the forearm's nearest point
    // moves against the normal that runs from it into the body.
    const rate: number = -AutoMovieEngineVector3.dot(
      read.contact.normal,
      AutoMovieEngineVector3.cross(
        axis,
        AutoMovieEngineVector3.subtract(read.contact.pointA, read.shoulder),
      ),
    );
    if (rate <= 0) break;
    abduction += ((CLEAR - read.contact.distance) / rate) * AutoMovieEngineSwingTwistBasis.DEG;
  }
  return [relaxed[0], abduction, relaxed[2]];
}
