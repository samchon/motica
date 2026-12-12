import type {
  IAutoMovieBone,
  IAutoMovieHumanPreparedSkin,
} from "@automovie/interface";

import type { IHumanSelfContactDeclaration } from "../internal/self-contact/IHumanSelfContactDeclaration";
import { captureJointPose } from "./captureJointPose";
import { humanCaptureSeatedKnees } from "./humanCaptureSeatedKnees";
import type { IHumanCaptureContactPose } from "./IHumanCaptureContactPose";
import { prepareHumanCaptureLimit } from "./prepareHumanCaptureLimit";
import { prepareHumanCapturePalmReach } from "./prepareHumanCapturePalmReach";

/**
 * List the poses of `f1@contact-matrix` (#5093): neutral, the arms adducted,
 * the elbow and the knee in deep flexion, a deep squat, seated with the
 * thighs together, the legs crossed, the arm across the chest, the hand on
 * the cheek, the chin to the chest, the jaw closed and open, a full blink and
 * each viseme the skin carries, including silence at rest.
 *
 * Deep flexions take the prepared rig's own limits. The two palm reaches
 * fit the rig to contact points on this person's skin.
 * Frontal adduction ends at clinical zero with the arms beside the trunk.
 * A one-sided pose moves the right side.
 *
 * Every pose declares the contacts of rest as touches: the lips on each
 * other, the lid margins over the globes, the tongue on the teeth, the gums
 * and the lining, and the teeth on each other. A flexion contact is a press
 * of the regions the flexion folds together: the forearm on the upper arm,
 * the calf on the thigh, the thigh on the abdomen, the chin on the neck and
 * chest, and the arm on the torso in adduction. Contacts between limbs or of
 * the hand on the face are touches, which no crossing satisfies.
 *
 * @param prepared The skin and skeleton whose surfaces and ranges bound the poses.
 * @param visemes The skin's viseme target names, such as `viseme_FF`.
 * @returns The poses in the subject's order.
 */
export function listHumanCaptureContactPoses(
  prepared: IAutoMovieHumanPreparedSkin,
  visemes: readonly string[],
): IHumanCaptureContactPose[] {
  const { skeleton } = prepared;
  const limit: ReturnType<typeof prepareHumanCaptureLimit> =
    prepareHumanCaptureLimit(skeleton);
  const reach: ReturnType<typeof prepareHumanCapturePalmReach> =
    prepareHumanCapturePalmReach(prepared);
  // Snijders et al. 2006, Table 1. Seated hip flexion and the upper and
  // lower thighs' changes when crossing the right leg over the left.
  // https://www.sciencedirect.com/science/article/pii/S0268003305002135
  const seated: number = 88;
  const raised: number = seated + 15;
  const touch = (
    a: string,
    b: string,
  ): IHumanSelfContactDeclaration => ({ regions: [a, b], kind: "touch" });
  const press = (
    a: string,
    b: string,
  ): IHumanSelfContactDeclaration => ({ regions: [a, b], kind: "press" });
  const sides = (
    make: (side: "left" | "right") => IHumanSelfContactDeclaration[],
    only?: "left" | "right",
  ): IHumanSelfContactDeclaration[] =>
    only === undefined ? [...make("left"), ...make("right")] : make(only);

  const rest: IHumanSelfContactDeclaration[] = [
    touch("head", "jaw"),
    touch("head", "lining"),
    touch("jaw", "lining"),
    touch("lining", "lining"),
    touch("head", "head"),
    touch("head", "eye.globe"),
    touch("head", "eye.globe.mirror"),
    ...["mouth.teeth.upper", "mouth.teeth.lower", "mouth.gum.upper", "mouth.gum.lower", "lining"].map(
      (region: string): IHumanSelfContactDeclaration =>
        touch("mouth.tongue", region),
    ),
    touch("mouth.teeth.upper", "mouth.teeth.lower"),
  ];
  const elbow = (side: "left" | "right"): IHumanSelfContactDeclaration[] => [
    press(`${side}LowerArm`, `${side}UpperArm`),
  ];
  const knee = (side: "left" | "right"): IHumanSelfContactDeclaration[] => [
    press(`${side}LowerLeg`, `${side}UpperLeg`),
  ];
  const hip = (side: "left" | "right"): IHumanSelfContactDeclaration[] => [
    press(`${side}UpperLeg`, "hips"),
    press(`${side}UpperLeg`, "spine"),
  ];
  const adduction = (side: "left" | "right"): IHumanSelfContactDeclaration[] =>
    ["chest", "upperChest", "spine", `${side}Shoulder`].map(
      (region: string): IHumanSelfContactDeclaration =>
        press(`${side}UpperArm`, region),
    );
  const chin: IHumanSelfContactDeclaration[] = [
    press("head", "neck"),
    press("jaw", "neck"),
    press("head", "upperChest"),
    press("jaw", "upperChest"),
  ];
  const legs: IHumanSelfContactDeclaration[] = [
    touch("leftUpperLeg", "rightUpperLeg"),
    touch("leftLowerLeg", "rightLowerLeg"),
    touch("leftUpperLeg", "rightLowerLeg"),
    touch("leftLowerLeg", "rightUpperLeg"),
  ];
  const hand: string[] = [
    "rightHand",
    ...skeleton.bones
      .map((bone: IAutoMovieBone): string => bone.bone)
      .filter(
        (bone: string): boolean =>
          bone.startsWith("right") &&
          /(Thumb|Index|Middle|Ring|Little)/.test(bone),
      ),
  ];
  const face = (
    name: string,
    expression: Record<string, number>,
    declarations: IHumanSelfContactDeclaration[] = [],
  ): IHumanCaptureContactPose => ({
    name,
    joints: [],
    expression,
    declarations: [...rest, ...declarations],
    closeup: ["head", 0.35],
    views: ["front", "front-right", "right"],
  });

  return [
    {
      name: "neutral",
      joints: [],
      expression: {},
      declarations: rest,
      closeup: null,
      views: ["front", "right"],
    },
    {
      name: "arms-adducted",
      // Kapandji, The Shoulder, Fig. 4. The trunk stops frontal adduction
      // at anatomical neutral. Further adduction requires flexion or extension.
      // https://graphics.cs.cmu.edu/nsp/course/16899-s16/papers/Kapandji.pdf
      joints: [
        captureJointPose("leftUpperArm", 0, 0, 0),
        captureJointPose("rightUpperArm", 0, 0, 0),
      ],
      expression: {},
      declarations: [...rest, ...sides(adduction)],
      closeup: ["chest", 1.1],
      views: ["front", "front-right", "back-right"],
    },
    {
      name: "elbow-deep-flexion",
      joints: [
        captureJointPose("rightUpperArm", 30, 15, 0),
        captureJointPose("rightLowerArm", limit("rightLowerArm", "flexion", "max")),
      ],
      expression: {},
      declarations: [...rest, ...sides(elbow, "right")],
      closeup: [
        "rightLowerArm", 0.5, "rightUpperArm", "rightHand",
        "rightIndexDistal", "rightMiddleDistal", "jaw", "leftUpperArm",
      ],
      views: ["front", "right", "front-right"],
    },
    {
      name: "knee-deep-flexion",
      joints: [
        captureJointPose("rightUpperLeg", 90, 0, 0),
        captureJointPose("rightLowerLeg", limit("rightLowerLeg", "flexion", "max")),
      ],
      expression: {},
      declarations: [...rest, ...sides(knee, "right"), ...sides(hip, "right")],
      closeup: ["rightLowerLeg", 0.7],
      views: ["right", "front-right", "below"],
    },
    {
      name: "deep-squat",
      joints: [
        captureJointPose("spine", 20),
        captureJointPose("chest", 10),
        captureJointPose("leftUpperLeg", limit("leftUpperLeg", "flexion", "max"), 20, 15),
        captureJointPose("rightUpperLeg", limit("rightUpperLeg", "flexion", "max"), 20, 15),
        captureJointPose("leftLowerLeg", limit("leftLowerLeg", "flexion", "max")),
        captureJointPose("rightLowerLeg", limit("rightLowerLeg", "flexion", "max")),
        captureJointPose("leftFoot", 30, 0, 0),
        captureJointPose("rightFoot", 30, 0, 0),
        captureJointPose("leftUpperArm", 80, 10, 0),
        captureJointPose("rightUpperArm", 80, 10, 0),
      ],
      expression: {},
      declarations: [...rest, ...sides(knee), ...sides(hip)],
      closeup: ["hips", 1.3],
      views: ["right", "front-right", "front"],
    },
    {
      name: "seated-thighs-together",
      joints: humanCaptureSeatedKnees(prepared, limit, seated),
      expression: {},
      declarations: [...rest, ...legs, ...sides(hip)],
      closeup: ["hips", 1.1, "leftUpperLeg", "rightUpperLeg", "leftLowerLeg", "rightLowerLeg"],
      views: ["front", "front-right", "below"],
    },
    {
      name: "legs-crossed",
      joints: [
        captureJointPose("leftUpperLeg", seated, -19, 0),
        captureJointPose("leftLowerLeg", seated),
        captureJointPose("rightUpperLeg", raised, -22, 17),
        captureJointPose("rightLowerLeg", raised),
      ],
      expression: {},
      declarations: [...rest, ...legs, ...sides(hip)],
      closeup: ["hips", 1.2, "leftUpperLeg", "rightUpperLeg", "leftLowerLeg", "rightLowerLeg"],
      views: ["front", "front-right", "right"],
    },
    {
      name: "arm-across-chest",
      joints: reach("chest"),
      expression: {},
      declarations: [
        ...rest,
        ...sides(adduction, "right"),
        ...["chest", "upperChest", "leftShoulder", "leftUpperArm"].flatMap(
          (region: string): IHumanSelfContactDeclaration[] => [
            touch("rightLowerArm", region),
            ...hand.map(
              (part: string): IHumanSelfContactDeclaration => touch(part, region),
            ),
          ],
        ),
      ],
      closeup: [
        "upperChest", 0.8, "rightUpperArm", "rightLowerArm",
        "rightHand", "rightMiddleDistal", "leftUpperArm",
      ],
      views: ["front", "front-left", "front-right"],
    },
    {
      name: "hand-on-cheek",
      joints: reach("cheek"),
      expression: {},
      declarations: [
        ...rest,
        ...sides(elbow, "right"),
        ...["head", "jaw"].flatMap((region: string): IHumanSelfContactDeclaration[] =>
          hand.map((part: string): IHumanSelfContactDeclaration => touch(part, region)),
        ),
      ],
      closeup: ["head", 0.6],
      views: ["front", "front-right", "right"],
    },
    {
      name: "chin-to-chest",
      joints: [
        captureJointPose("neck", limit("neck", "flexion", "max")),
        captureJointPose("head", limit("head", "flexion", "max")),
      ],
      expression: {},
      declarations: [...rest, ...chin],
      closeup: ["neck", 0.5],
      views: ["right", "front-right", "front"],
    },
    face("jaw-closed", {}),
    face("jaw-open", { jawOpen: 1 }),
    face("full-blink", { eyeBlinkLeft: 1, eyeBlinkRight: 1 }),
    ...visemes.map(
      (target: string): IHumanCaptureContactPose =>
        face(
          target,
          target === "viseme_sil" ? {} : { [target]: 1 },
          target === "viseme_FF"
            ? [touch("lining", "mouth.teeth.upper"), touch("jaw", "mouth.teeth.upper")]
            : [],
        ),
    ),
  ];
}
