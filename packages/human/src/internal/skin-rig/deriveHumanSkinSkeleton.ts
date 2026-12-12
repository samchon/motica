import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieBone,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieJointAxes,
  IAutoMovieJointConstraint,
  IAutoMovieQuaternion,
  IAutoMovieRestFrame,
  IAutoMovieSkinRollHelper,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_EYE_TURN } from "../eye-rig/HUMAN_EYE_TURN";
import type { IHumanDerivedSkinRig } from "./IHumanDerivedSkinRig";
import type { IHumanJawRig } from "./IHumanJawRig";
import type { IHumanSkinBoneSegment } from "./IHumanSkinBoneSegment";
import { mirrorSegmentFrame } from "./mirrorSegmentFrame";
import { segmentFrameToQuaternion } from "./segmentFrameToQuaternion";

const IDENTITY_AXES: readonly [
  AutoMovieVector3Tuple,
  AutoMovieVector3Tuple,
  AutoMovieVector3Tuple,
] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const IDENTITY_QUAT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const UNIT_SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

/**
 * Derive the complete 55-bone humanoid skeleton, 6 VRM 1.0 roll-constrained
 * twist helpers, clinical joint axes (ISB conventions with exact bilateral
 * pseudovector symmetry), automatic clinical rest-frame calibration and 61
 * anatomical bone segments directly from a realized Human's segment frames
 * (millimetres, right-handed +X forward, +Y up, +Z anatomical right).
 *
 * Spine subdivisions follow MPFB2 `rig.default.json` vertebral proportions
 * (`spine04` 15%, `spine03` 41%, `spine01` 68% of pelvis-to-neck-base span)
 * anchored along the internal vertebral column rather than the anterior
 * sternal notch.
 *
 * @param frames The segment frames, millimetres.
 * @param jaw The jaw's joint and channels.
 * @param skeletonId The skeleton's id.
 */
export function deriveHumanSkinSkeleton(
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  jaw: IHumanJawRig,
  skeletonId: string = "human-realistic",
): IHumanDerivedSkinRig {
  const pelvis: IAutoMovieHumanSegmentFrame = requireFrame(frames, "pelvis");
  const thorax: IAutoMovieHumanSegmentFrame = requireFrame(frames, "thorax");
  const head: IAutoMovieHumanSegmentFrame = requireFrame(frames, "head");
  // Native (+Z) frames belong to the anatomical right side in right-handed (+X fwd, +Y up, +Z right).
  const eyeRight: IAutoMovieHumanSegmentFrame = requireFrame(frames, "eye");
  const humerusRight: IAutoMovieHumanSegmentFrame = requireFrame(
    frames,
    "humerus",
  );
  const forearmRight: IAutoMovieHumanSegmentFrame = requireFrame(
    frames,
    "forearm",
  );
  const handRight: IAutoMovieHumanSegmentFrame = requireFrame(frames, "hand");
  const femurRight: IAutoMovieHumanSegmentFrame = requireFrame(frames, "femur");
  const tibiaRight: IAutoMovieHumanSegmentFrame = requireFrame(frames, "tibia");
  const footRight: IAutoMovieHumanSegmentFrame = requireFrame(frames, "foot");

  const toeProxNames: readonly string[] = [
    "bigtoe.proximal",
    "indextoe.proximal",
    "middletoe.proximal",
    "ringtoe.proximal",
    "littletoe.proximal",
  ];
  const toeProxFrames: IAutoMovieHumanSegmentFrame[] = toeProxNames.map(
    (name: string): IAutoMovieHumanSegmentFrame => requireFrame(frames, name),
  );
  const toesOriginRight: AutoMovieVector3Tuple = [
    toeProxFrames.reduce((s, f) => s + f.origin[0], 0) / toeProxFrames.length,
    toeProxFrames.reduce((s, f) => s + f.origin[1], 0) / toeProxFrames.length,
    toeProxFrames.reduce((s, f) => s + f.origin[2], 0) / toeProxFrames.length,
  ];
  const toesRight: IAutoMovieHumanSegmentFrame = {
    origin: toesOriginRight,
    axes: [
      [...footRight.axes[0]],
      [...footRight.axes[1]],
      [...footRight.axes[2]],
    ],
  };

  // Place vertebral pivots along the internal spinal column (centered between
  // posterior humeral plane and anterior thorax/head centerline) so trunk
  // flexion bends around the spine rather than the anterior sternum.
  const spineBottom: AutoMovieVector3Tuple = [
    pelvis.origin[0] * 0.55 + humerusRight.origin[0] * 0.45,
    pelvis.origin[1],
    0,
  ];
  const spineTop: AutoMovieVector3Tuple = [
    head.origin[0] * 0.5 + humerusRight.origin[0] * 0.5,
    thorax.origin[1],
    0,
  ];

  // Spine fractions calibrated from MPFB2 rig.default.json (spine04=0.148, spine03=0.409, spine01=0.676).
  const spineFrame: IAutoMovieHumanSegmentFrame = {
    origin: lerp3(spineBottom, spineTop, 0.15),
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  const chestFrame: IAutoMovieHumanSegmentFrame = {
    origin: lerp3(spineBottom, spineTop, 0.41),
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  const upperChestFrame: IAutoMovieHumanSegmentFrame = {
    origin: lerp3(spineBottom, spineTop, 0.68),
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  const neckFrame: IAutoMovieHumanSegmentFrame = {
    origin: [...spineTop],
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  const headFrame: IAutoMovieHumanSegmentFrame = {
    origin: [...head.origin],
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  // The jaw turns about the centre of rotation of MetaHuman's opening.
  const jawFrame: IAutoMovieHumanSegmentFrame = {
    origin: [...jaw.pivot],
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };
  let abduction: number = 0;
  let twist: number = 0;
  for (const channel of jaw.channels) {
    abduction = Math.max(abduction, Math.abs(channel.abduction));
    twist = Math.max(twist, Math.abs(channel.twist));
  }
  // Sternoclavicular pivot on upperChest toward glenohumeral joint (MPFB2 clavicle proportions).
  const clavicleRight: IAutoMovieHumanSegmentFrame = {
    origin: [
      spineTop[0] * 0.5 + humerusRight.origin[0] * 0.5,
      humerusRight.origin[1] + 0.015,
      humerusRight.origin[2] * 0.22,
    ],
    axes: [[...IDENTITY_AXES[0]], [...IDENTITY_AXES[1]], [...IDENTITY_AXES[2]]],
  };

  // Detect whether the forearm frame is ISB neutral-pronated (local -X aligned
  // with humeral epicondylar +Z) vs world-aligned (local +Z aligned with +Z).
  const forearmIsNeutralPronated: boolean =
    dot3(forearmRight.axes[0], humerusRight.axes[2]) < -0.5;
  const thumbRightFrame: IAutoMovieHumanSegmentFrame = requireFrame(
    frames,
    "thumb.metacarpal",
  );
  const thumbIsMedialZ: boolean =
    Math.abs(dot3(thumbRightFrame.axes[2], [0, 0, 1])) > 0.5 &&
    dot3(thumbRightFrame.axes[2], [0, 0, 1]) < 0;

  // Compute natural rest-pose clinical offsets directly from the realized limb geometry
  // so clinical angles are shape- and rest-pose-invariant (0 deg = anatomical neutral).
  const humDir: AutoMovieVector3Tuple = unitSub(
    forearmRight.origin,
    humerusRight.origin,
  );
  const armRestAbductionDeg: number =
    (Math.atan2(Math.max(0, humDir[2]), Math.max(1e-6, -humDir[1])) * 180) /
    Math.PI;
  const foreDir: AutoMovieVector3Tuple = unitSub(
    handRight.origin,
    forearmRight.origin,
  );
  const elbowRestCos: number = Math.max(-1, Math.min(1, dot3(humDir, foreDir)));
  const elbowRestFlexDeg: number = (Math.acos(elbowRestCos) * 180) / Math.PI;

  const axialAxes: IAutoMovieJointAxes = {
    flexion: { x: 0, y: 0, z: -1 },
    abduction: { x: 1, y: 0, z: 0 },
    twist: { x: 0, y: 1, z: 0 },
  };
  const jawAxes: IAutoMovieJointAxes = {
    flexion: { x: 0, y: 0, z: -1 },
    abduction: { x: 0, y: -1, z: 0 },
    twist: { x: 1, y: 0, z: 0 },
  };
  // The eye turns down by flexion and toward the model's left by twist, as
  // the engine's gaze channels turn it; its roll about the line of sight is
  // closed, as Listing's law holds it (Source: von Helmholtz, Handbuch der
  // physiologischen Optik, 1867, section 27).
  const eyeAxes: IAutoMovieJointAxes = {
    flexion: { x: 0, y: 0, z: -1 },
    abduction: { x: 1, y: 0, z: 0 },
    twist: { x: 0, y: 1, z: 0 },
  };
  // latSign: +1 on right (+Z), -1 on left (-Z).
  function clavicleAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    return {
      flexion: { x: 0, y: latSign, z: 0 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: 0, z: latSign },
    };
  }
  function limbDistalAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    return {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: -latSign, z: 0 },
      twistPlacement: "distal",
    };
  }
  function elbowAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    if (forearmIsNeutralPronated) {
      return {
        flexion: { x: -latSign, y: 0, z: 0 },
        abduction: { x: 0, y: 0, z: 1 },
        twist: { x: 0, y: latSign, z: 0 },
        twistPlacement: "distal",
      };
    }
    return {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: latSign, z: 0 },
      twistPlacement: "distal",
    };
  }
  function thumbAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    if (thumbIsMedialZ) {
      return {
        flexion: { x: -latSign, y: 0, z: 0 },
        abduction: { x: 0, y: 0, z: 1 },
        twist: { x: 0, y: -latSign, z: 0 },
      };
    }
    return {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: -latSign, z: 0 },
    };
  }
  function kneeAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    return {
      flexion: { x: 0, y: 0, z: -1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: -latSign, z: 0 },
    };
  }
  function footAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    return {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: -latSign, z: 0 },
    };
  }
  function digitAxes(latSign: 1 | -1): IAutoMovieJointAxes {
    return {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: -latSign, y: 0, z: 0 },
      twist: { x: 0, y: -latSign, z: 0 },
    };
  }

  const worldBones: IWorldBoneFrame[] = [
    {
      bone: "hips",
      parent: null,
      frame: pelvis,
      axes: axialAxes,
      constraint: {
        flexion: range(-180, 180),
        abduction: range(-180, 180),
        twist: range(-180, 180),
      },
    },
    {
      bone: "spine",
      parent: "hips",
      frame: spineFrame,
      axes: axialAxes,
      constraint: {
        flexion: range(-30, 50),
        abduction: range(-30, 30),
        twist: range(-30, 30),
      },
    },
    {
      bone: "chest",
      parent: "spine",
      frame: chestFrame,
      axes: axialAxes,
      constraint: {
        flexion: range(-25, 45),
        abduction: range(-25, 25),
        twist: range(-35, 35),
      },
    },
    {
      bone: "upperChest",
      parent: "chest",
      frame: upperChestFrame,
      axes: axialAxes,
      constraint: {
        flexion: range(-20, 30),
        abduction: range(-20, 20),
        twist: range(-25, 25),
      },
    },
    {
      bone: "neck",
      parent: "upperChest",
      frame: neckFrame,
      axes: axialAxes,
      constraint: {
        flexion: range(-45, 50),
        abduction: range(-40, 40),
        twist: range(-60, 60),
      },
    },
    {
      bone: "head",
      parent: "neck",
      frame: headFrame,
      axes: axialAxes,
      constraint: {
        flexion: range(-35, 40),
        abduction: range(-30, 30),
        twist: range(-50, 50),
      },
    },
    {
      bone: "jaw",
      parent: "head",
      frame: jawFrame,
      axes: jawAxes,
      // The jaw closes no further than rest, where the lips touch and the
      // teeth stand in occlusion: past it the lower crowns and lip would pass
      // through the upper ones. It opens to the maximal opening and turns
      // aside as far as its channels turn it.
      constraint: {
        flexion: range(0, jaw.flexionLimit),
        abduction: range(-abduction, abduction),
        twist: range(-twist, twist),
      },
    },
    {
      bone: "leftEye",
      parent: "head",
      frame: mirrorSegmentFrame({
        origin: [...eyeRight.origin],
        axes: [
          [...IDENTITY_AXES[0]],
          [...IDENTITY_AXES[1]],
          [...IDENTITY_AXES[2]],
        ],
      }),
      axes: eyeAxes,
      // Positive twist turns the left eye out.
      constraint: {
        flexion: range(-HUMAN_EYE_TURN.up, HUMAN_EYE_TURN.down),
        abduction: null,
        twist: range(-HUMAN_EYE_TURN.inner, HUMAN_EYE_TURN.outer),
      },
    },
    {
      bone: "rightEye",
      parent: "head",
      frame: {
        origin: [...eyeRight.origin],
        axes: [
          [...IDENTITY_AXES[0]],
          [...IDENTITY_AXES[1]],
          [...IDENTITY_AXES[2]],
        ],
      },
      axes: eyeAxes,
      // Positive twist turns the right eye in.
      constraint: {
        flexion: range(-HUMAN_EYE_TURN.up, HUMAN_EYE_TURN.down),
        abduction: null,
        twist: range(-HUMAN_EYE_TURN.outer, HUMAN_EYE_TURN.inner),
      },
    },
  ];

  const fingerDefs: readonly {
    prefix: "Thumb" | "Index" | "Middle" | "Ring" | "Little";
    sourcePrefix: "thumb" | "index" | "middle" | "ring" | "pinky";
    segments: readonly [
      { boneSuffix: string; frameSuffix: string; maxFlex: number },
      { boneSuffix: string; frameSuffix: string; maxFlex: number },
      { boneSuffix: string; frameSuffix: string; maxFlex: number },
    ];
  }[] = [
    {
      prefix: "Thumb",
      sourcePrefix: "thumb",
      segments: [
        { boneSuffix: "Metacarpal", frameSuffix: "metacarpal", maxFlex: 60 },
        { boneSuffix: "Proximal", frameSuffix: "proximal", maxFlex: 70 },
        { boneSuffix: "Distal", frameSuffix: "distal", maxFlex: 85 },
      ],
    },
    {
      prefix: "Index",
      sourcePrefix: "index",
      segments: [
        { boneSuffix: "Proximal", frameSuffix: "proximal", maxFlex: 95 },
        { boneSuffix: "Intermediate", frameSuffix: "middle", maxFlex: 110 },
        { boneSuffix: "Distal", frameSuffix: "distal", maxFlex: 80 },
      ],
    },
    {
      prefix: "Middle",
      sourcePrefix: "middle",
      segments: [
        { boneSuffix: "Proximal", frameSuffix: "proximal", maxFlex: 95 },
        { boneSuffix: "Intermediate", frameSuffix: "middle", maxFlex: 110 },
        { boneSuffix: "Distal", frameSuffix: "distal", maxFlex: 80 },
      ],
    },
    {
      prefix: "Ring",
      sourcePrefix: "ring",
      segments: [
        { boneSuffix: "Proximal", frameSuffix: "proximal", maxFlex: 95 },
        { boneSuffix: "Intermediate", frameSuffix: "middle", maxFlex: 110 },
        { boneSuffix: "Distal", frameSuffix: "distal", maxFlex: 80 },
      ],
    },
    {
      prefix: "Little",
      sourcePrefix: "pinky",
      segments: [
        { boneSuffix: "Proximal", frameSuffix: "proximal", maxFlex: 95 },
        { boneSuffix: "Intermediate", frameSuffix: "middle", maxFlex: 110 },
        { boneSuffix: "Distal", frameSuffix: "distal", maxFlex: 80 },
      ],
    },
  ];

  const restFrames: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>> =
    {};

  for (const side of ["left", "right"] as const) {
    const latSign: 1 | -1 = side === "right" ? 1 : -1;
    const oriented = (
      rightFrame: IAutoMovieHumanSegmentFrame,
    ): IAutoMovieHumanSegmentFrame =>
      side === "right" ? rightFrame : mirrorSegmentFrame(rightFrame);

    const shoulderBone = `${side}Shoulder` as AutoMovieHumanoidBone;
    const upperArmBone = `${side}UpperArm` as AutoMovieHumanoidBone;
    const lowerArmBone = `${side}LowerArm` as AutoMovieHumanoidBone;
    const handBone = `${side}Hand` as AutoMovieHumanoidBone;

    if (armRestAbductionDeg > 5) {
      restFrames[upperArmBone] = {
        abduction: { sign: 1, neutral: armRestAbductionDeg },
      };
    }
    if (elbowRestFlexDeg > 5) {
      restFrames[lowerArmBone] = {
        flexion: { sign: 1, neutral: elbowRestFlexDeg },
      };
    }

    worldBones.push(
      {
        bone: shoulderBone,
        parent: "upperChest",
        frame: oriented(clavicleRight),
        axes: clavicleAxes(latSign),
        constraint: {
          flexion: range(-20, 25),
          abduction: range(-15, 35),
          twist: range(-20, 20),
        },
      },
      {
        bone: upperArmBone,
        parent: shoulderBone,
        frame: oriented(humerusRight),
        axes: limbDistalAxes(latSign),
        constraint: {
          flexion: range(-65, 180),
          abduction: range(-45, 180),
          twist: range(-95, 95),
        },
      },
      {
        bone: lowerArmBone,
        parent: upperArmBone,
        frame: oriented(forearmRight),
        axes: elbowAxes(latSign),
        constraint: {
          flexion: range(-10, 150),
          abduction: range(-10, 10),
          twist: range(-90, 90),
        },
      },
      {
        bone: handBone,
        parent: lowerArmBone,
        frame: oriented(handRight),
        axes: digitAxes(latSign),
        constraint: {
          flexion: range(-75, 80),
          abduction: range(-35, 25),
          twist: range(-15, 15),
        },
      },
    );

    for (const finger of fingerDefs) {
      let parentBone: AutoMovieHumanoidBone = handBone;
      for (let s: number = 0; s < finger.segments.length; ++s) {
        const seg = finger.segments[s]!;
        const bone =
          `${side}${finger.prefix}${seg.boneSuffix}` as AutoMovieHumanoidBone;
        const rightDigitFrame: IAutoMovieHumanSegmentFrame = requireFrame(
          frames,
          `${finger.sourcePrefix}.${seg.frameSuffix}`,
        );
        worldBones.push({
          bone,
          parent: parentBone,
          frame: oriented(rightDigitFrame),
          axes:
            finger.prefix === "Thumb"
              ? thumbAxes(latSign)
              : digitAxes(latSign),
          constraint: {
            flexion: range(-25, seg.maxFlex),
            abduction: s === 0 ? range(-30, 30) : range(-8, 8),
            twist:
              finger.prefix === "Thumb" && s === 0
                ? range(-45, 45)
                : range(-10, 10),
          },
        });
        parentBone = bone;
      }
    }

    const upperLegBone = `${side}UpperLeg` as AutoMovieHumanoidBone;
    const lowerLegBone = `${side}LowerLeg` as AutoMovieHumanoidBone;
    const footBone = `${side}Foot` as AutoMovieHumanoidBone;
    const toesBone = `${side}Toes` as AutoMovieHumanoidBone;

    worldBones.push(
      {
        bone: upperLegBone,
        parent: "hips",
        frame: oriented(femurRight),
        // ISB hip JCS (https://www.isbweb.org/standards/hip.pdf, p. 3).
        // Flexion stays on the pelvis. The abduction axis moves with
        // flexion so a seated thigh can still swing toward the midline.
        axes: {
          ...limbDistalAxes(latSign),
          rotationOrder: "flexion-abduction-twist",
        },
        constraint: {
          flexion: range(-35, 135),
          abduction: range(-35, 70),
          twist: range(-55, 55),
        },
      },
      {
        bone: lowerLegBone,
        parent: upperLegBone,
        frame: oriented(tibiaRight),
        axes: kneeAxes(latSign),
        constraint: {
          flexion: range(-5, 150),
          abduction: range(-8, 8),
          twist: range(-30, 30),
        },
      },
      {
        bone: footBone,
        parent: lowerLegBone,
        frame: oriented(footRight),
        axes: footAxes(latSign),
        constraint: {
          flexion: range(-55, 35),
          abduction: range(-30, 30),
          twist: range(-25, 25),
        },
      },
      {
        bone: toesBone,
        parent: footBone,
        frame: oriented(toesRight),
        axes: footAxes(latSign),
        constraint: {
          flexion: range(-45, 70),
          abduction: range(-15, 15),
          twist: range(-10, 10),
        },
      },
    );
  }

  const byName: Map<AutoMovieHumanoidBone, IWorldBoneFrame> = new Map(
    worldBones.map((w): [AutoMovieHumanoidBone, IWorldBoneFrame] => [w.bone, w]),
  );
  const bones: IAutoMovieBone[] = worldBones.map(
    (entry: IWorldBoneFrame): IAutoMovieBone => {
      const parentEntry: IWorldBoneFrame | null =
        entry.parent === null ? null : (byName.get(entry.parent) ?? null);
      return {
        bone: entry.bone,
        parent: entry.parent,
        rest: relativeTransform(parentEntry?.frame ?? null, entry.frame),
        constraint: entry.constraint,
        axes: entry.axes,
      };
    },
  );

  const jointAxes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>> =
    {};
  for (const entry of worldBones) jointAxes[entry.bone] = entry.axes;

  // Six VRM 1.0 roll-constrained limb twist helpers (MPFB2 01/02 split convention).
  const identityTransform: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: IDENTITY_QUAT,
    scale: UNIT_SCALE,
  };
  const rollHelpers: IAutoMovieSkinRollHelper[] = [
    {
      name: "leftUpperArmTwist",
      parent: "leftUpperArm",
      source: "leftUpperArm",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
    {
      name: "rightUpperArmTwist",
      parent: "rightUpperArm",
      source: "rightUpperArm",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
    {
      name: "leftLowerArmTwist",
      parent: "leftLowerArm",
      source: "leftLowerArm",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
    {
      name: "rightLowerArmTwist",
      parent: "rightLowerArm",
      source: "rightLowerArm",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
    {
      name: "leftUpperLegTwist",
      parent: "leftUpperLeg",
      source: "leftUpperLeg",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
    {
      name: "rightUpperLegTwist",
      parent: "rightUpperLeg",
      source: "rightUpperLeg",
      rest: identityTransform,
      rollAxis: "y",
      weight: -1,
    },
  ];

  // Build world positions and anatomical bone segments for all 61 joints.
  const jointPositions: Map<AutoMovieSkinJoint, AutoMovieVector3Tuple> =
    new Map();
  for (const entry of worldBones)
    jointPositions.set(entry.bone, [...entry.frame.origin]);
  for (const helper of rollHelpers)
    jointPositions.set(helper.name, [...byName.get(helper.parent)!.frame.origin]);

  const originOf = (bone: AutoMovieHumanoidBone): AutoMovieVector3Tuple =>
    byName.get(bone)!.frame.origin;

  const segments: IHumanSkinBoneSegment[] = [
    {
      joint: "hips",
      head: [pelvis.origin[0], pelvis.origin[1] - 0.08, 0],
      tail: originOf("spine"),
      radius: 0.14,
    },
    {
      joint: "spine",
      head: originOf("spine"),
      tail: originOf("chest"),
      radius: 0.12,
    },
    {
      joint: "chest",
      head: originOf("chest"),
      tail: originOf("upperChest"),
      radius: 0.135,
    },
    {
      joint: "upperChest",
      head: originOf("upperChest"),
      tail: originOf("neck"),
      radius: 0.13,
    },
    {
      joint: "neck",
      head: originOf("neck"),
      tail: originOf("head"),
      radius: 0.055,
    },
    {
      joint: "head",
      head: originOf("head"),
      tail: [head.origin[0], head.origin[1] + 0.14, 0],
      radius: 0.09,
    },
    {
      joint: "jaw",
      head: originOf("jaw"),
      tail: [...jaw.incisor],
      radius: 0.045,
    },
    {
      joint: "leftEye",
      head: originOf("leftEye"),
      tail: [
        originOf("leftEye")[0] + 0.014,
        originOf("leftEye")[1],
        originOf("leftEye")[2],
      ],
      radius: 0.013,
    },
    {
      joint: "rightEye",
      head: originOf("rightEye"),
      tail: [
        originOf("rightEye")[0] + 0.014,
        originOf("rightEye")[1],
        originOf("rightEye")[2],
      ],
      radius: 0.013,
    },
  ];

  for (const side of ["left", "right"] as const) {
    const sh = originOf(`${side}Shoulder` as AutoMovieHumanoidBone);
    const ua = originOf(`${side}UpperArm` as AutoMovieHumanoidBone);
    const la = originOf(`${side}LowerArm` as AutoMovieHumanoidBone);
    const ha = originOf(`${side}Hand` as AutoMovieHumanoidBone);
    const midUa = lerp3(ua, la, 0.45);
    const midLa = lerp3(la, ha, 0.5);
    const ul = originOf(`${side}UpperLeg` as AutoMovieHumanoidBone);
    const ll = originOf(`${side}LowerLeg` as AutoMovieHumanoidBone);
    const ft = originOf(`${side}Foot` as AutoMovieHumanoidBone);
    const to = originOf(`${side}Toes` as AutoMovieHumanoidBone);
    const midUl = lerp3(ul, ll, 0.35);

    const midFinger = originOf(
      `${side}MiddleProximal` as AutoMovieHumanoidBone,
    );
    const handTip = lerp3(ha, midFinger, 1.0);
    const toeTip: AutoMovieVector3Tuple = [to[0] + 0.055, to[1] - 0.005, to[2]];

    segments.push(
      {
        joint: `${side}Shoulder` as AutoMovieSkinJoint,
        head: sh,
        tail: ua,
        radius: 0.075,
      },
      {
        joint: `${side}UpperArmTwist` as AutoMovieSkinJoint,
        head: ua,
        tail: midUa,
        radius: 0.05,
      },
      {
        joint: `${side}UpperArm` as AutoMovieSkinJoint,
        head: midUa,
        tail: la,
        radius: 0.045,
      },
      {
        joint: `${side}LowerArmTwist` as AutoMovieSkinJoint,
        head: la,
        tail: midLa,
        radius: 0.04,
      },
      {
        joint: `${side}LowerArm` as AutoMovieSkinJoint,
        head: midLa,
        tail: ha,
        radius: 0.032,
      },
      {
        joint: `${side}Hand` as AutoMovieSkinJoint,
        head: ha,
        tail: handTip,
        radius: 0.035,
      },
      {
        joint: `${side}UpperLegTwist` as AutoMovieSkinJoint,
        head: ul,
        tail: midUl,
        radius: 0.085,
      },
      {
        joint: `${side}UpperLeg` as AutoMovieSkinJoint,
        head: midUl,
        tail: ll,
        radius: 0.07,
      },
      {
        joint: `${side}LowerLeg` as AutoMovieSkinJoint,
        head: ll,
        tail: ft,
        radius: 0.055,
      },
      {
        joint: `${side}Foot` as AutoMovieSkinJoint,
        head: ft,
        tail: to,
        radius: 0.045,
      },
      {
        joint: `${side}Toes` as AutoMovieSkinJoint,
        head: to,
        tail: toeTip,
        radius: 0.025,
      },
    );

    for (const finger of fingerDefs) {
      const b0 = originOf(
        `${side}${finger.prefix}${finger.segments[0].boneSuffix}` as AutoMovieHumanoidBone,
      );
      const b1 = originOf(
        `${side}${finger.prefix}${finger.segments[1].boneSuffix}` as AutoMovieHumanoidBone,
      );
      const b2 = originOf(
        `${side}${finger.prefix}${finger.segments[2].boneSuffix}` as AutoMovieHumanoidBone,
      );
      const d12: AutoMovieVector3Tuple = [
        b2[0] - b1[0],
        b2[1] - b1[1],
        b2[2] - b1[2],
      ];
      const tip: AutoMovieVector3Tuple = [
        b2[0] + d12[0] * 0.85,
        b2[1] + d12[1] * 0.85,
        b2[2] + d12[2] * 0.85,
      ];
      const rad: number = finger.prefix === "Thumb" ? 0.011 : 0.0085;
      segments.push(
        {
          joint:
            `${side}${finger.prefix}${finger.segments[0].boneSuffix}` as AutoMovieSkinJoint,
          head: b0,
          tail: b1,
          radius: rad,
        },
        {
          joint:
            `${side}${finger.prefix}${finger.segments[1].boneSuffix}` as AutoMovieSkinJoint,
          head: b1,
          tail: b2,
          radius: rad * 0.9,
        },
        {
          joint:
            `${side}${finger.prefix}${finger.segments[2].boneSuffix}` as AutoMovieSkinJoint,
          head: b2,
          tail: tip,
          radius: rad * 0.8,
        },
      );
    }
  }

  return {
    skeleton: { id: skeletonId, bones },
    rollHelpers,
    jointAxes,
    restFrames,
    jointPositions,
    segments,
  };
}

interface IWorldBoneFrame {
  bone: AutoMovieHumanoidBone;
  parent: AutoMovieHumanoidBone | null;
  frame: IAutoMovieHumanSegmentFrame; // origin in metres
  axes: IAutoMovieJointAxes;
  constraint: IAutoMovieJointConstraint;
}

function mmToMetresFrame(
  frame: IAutoMovieHumanSegmentFrame,
): IAutoMovieHumanSegmentFrame {
  return {
    origin: [
      frame.origin[0] / 1000,
      frame.origin[1] / 1000,
      frame.origin[2] / 1000,
    ],
    axes: [[...frame.axes[0]], [...frame.axes[1]], [...frame.axes[2]]],
  };
}

function lerp3(
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
  t: number,
): AutoMovieVector3Tuple {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function dot3(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function unitSub(
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
): AutoMovieVector3Tuple {
  const dx: number = a[0] - b[0];
  const dy: number = a[1] - b[1];
  const dz: number = a[2] - b[2];
  const len: number = Math.hypot(dx, dy, dz);
  if (len <= 1e-9) return [0, -1, 0];
  return [dx / len, dy / len, dz / len];
}

function relativeTransform(
  parent: IAutoMovieHumanSegmentFrame | null,
  child: IAutoMovieHumanSegmentFrame,
): IAutoMovieTransform {
  if (parent === null) {
    return {
      translation: {
        x: child.origin[0],
        y: child.origin[1],
        z: child.origin[2],
      },
      rotation: segmentFrameToQuaternion(child.axes),
      scale: UNIT_SCALE,
    };
  }
  const d: AutoMovieVector3Tuple = [
    child.origin[0] - parent.origin[0],
    child.origin[1] - parent.origin[1],
    child.origin[2] - parent.origin[2],
  ];
  const [px, py, pz] = parent.axes;
  const [cx, cy, cz] = child.axes;
  const translation: IAutoMovieVector3 = {
    x: dot3(px, d),
    y: dot3(py, d),
    z: dot3(pz, d),
  };
  const relAxes: [
    AutoMovieVector3Tuple,
    AutoMovieVector3Tuple,
    AutoMovieVector3Tuple,
  ] = [
    [dot3(px, cx), dot3(py, cx), dot3(pz, cx)],
    [dot3(px, cy), dot3(py, cy), dot3(pz, cy)],
    [dot3(px, cz), dot3(py, cz), dot3(pz, cz)],
  ];
  return {
    translation,
    rotation: segmentFrameToQuaternion(relAxes),
    scale: UNIT_SCALE,
  };
}

function requireFrame(
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  name: string,
): IAutoMovieHumanSegmentFrame {
  const f: IAutoMovieHumanSegmentFrame | undefined = frames.get(name);
  if (f === undefined)
    throw new Error(`deriveHumanSkinSkeleton: missing anatomical frame "${name}"`);
  return mmToMetresFrame(f);
}

function range(min: number, max: number): { min: number; max: number } {
  return { min, max };
}
