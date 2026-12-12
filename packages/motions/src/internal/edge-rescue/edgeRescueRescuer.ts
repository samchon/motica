import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEdgeRescue,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupport,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { GET_UP_POSES } from "../floor-support/recovery/GET_UP_POSES";
import { LIE_DOWN_POSES } from "../floor-support/recovery/LIE_DOWN_POSES";
import {
  prepareStuntFallLowest,
} from "../human-reaction/fall/stunt-fall-pose/prepareStuntFallLowest";
import { planSupport } from "../support-contacts/planSupport";
import type { IEdgeRescueScene } from "./IEdgeRescueScene";

/**
 * The rescuer's part in an edge rescue on the shared support law: from
 * standing, down onto the knees and hands at the lip, then prone with the right
 * arm hanging straight down over the lip to the grip by the release; holding
 * the catch through the arrest; hauling back onto the knees in two stances as
 * the grip rises past the lip and back over the top; and kneeling up at the
 * end. From the catch to the end of the haul the right hand's goal follows the
 * scene's grip path exactly, so both hands share one grip frame. A missed catch
 * ends prone, the hand empty.
 *
 * @param context The rescuer's context, standing on the top behind the lip.
 * @param p The parameters.
 * @param scene The shared scene.
 * @returns The rescuer's plan.
 */
export function edgeRescueRescuer(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanEdgeRescue.IParams>,
  p: IAutoMovieMotionHumanEdgeRescue.IParams,
  scene: IEdgeRescueScene,
): ReturnType<typeof planSupport> {
  const measure: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  function back(behind: number, aside: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        scene.lip,
        AutoMovieEngineVector3.scale(scene.out, -behind),
      ),
      AutoMovieEngineVector3.scale(scene.along, aside),
    );
  }
  // A contact on the ledge's top at a staged point, and the point it names.
  function bear(
    part: IAutoMovieMotionHumanSupport.Part,
    key: string,
    point: IAutoMovieVector3,
  ): IPlace {
    return {
      contact: {
        part,
        kind: "bear",
        target: { kind: "prop", subject: p.ledge, point: key },
      },
      staged: { key, point, normal: up },
    };
  }
  function knees(behind: number): IPlace[] {
    return (["left", "right"] as const).map(
      (side: AutoMovieHumanSide): IPlace =>
        bear(
          `${side}Knee`,
          `${side}Knee${behind}`,
          back(behind, side === "left" ? KNEES : -KNEES),
        ),
    );
  }
  function grip(key: string, point: IAutoMovieVector3): IPlace {
    return {
      contact: {
        part: "rightHand",
        kind: "grip",
        target: { kind: "prop", subject: p.ledge, point: key },
      },
      staged: {
        key,
        point,
        normal: AutoMovieEngineVector3.scale(scene.out, -1),
      },
    };
  }
  const poseBonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
  );
  const entry: IAutoMovieResolvedBones = poseBonesOf(context.entry.pose);
  const feet: IPlace[] = (["left", "right"] as const).map(
    (side: AutoMovieHumanSide): IPlace =>
      bear(
        `${side}Foot`,
        `${side}FootStart`,
        entry[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition,
      ),
  );
  const kneelAt: number = measure.hipHeight + 0.2;
  // Prone, the body lies as the reaching pose holds it: its right palm over
  // the grip, so the arm hangs straight down to it from its own shoulder,
  // and its front, knees and free palm each bearing on the top where that
  // pose puts their surfaces (a prone foot's sole faces up, so it bears
  // nothing), above the top by their height over the pose's lowest point.
  const prone0: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: REACHING.pitch,
    roll: REACHING.roll,
    joints: REACHING.joints,
    limbs: {},
  };
  const lying: IAutoMovieResolvedBones = poseBonesOf(
    prepareResolveHumanPosture(context.body)(prone0).pose,
  );
  // The surface it rests on is read with the arm along the body, as the
  // lying pose holds it: the reaching arm hangs below the top, over the lip.
  const low: number = prepareStuntFallLowest(context.body)({
    ...prone0,
    joints: LIE_DOWN_POSES.prone.joints,
  });
  function surface(region: AutoMovieHumanoidRegion): IAutoMovieVector3 {
    const area: IAutoMovieMotionHumanActionContext["body"]["surfaces"]["regions"][AutoMovieHumanoidRegion] =
      context.body.surfaces.regions[region];
    const bone: IAutoMovieResolvedBone =
      lying[AutoMovieEngineBoneIndex[area.bone]]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, area.point),
    );
  }
  const palm: IAutoMovieVector3 = surface("palmRight");
  // At yaw 0 the prone head lies toward +Z, the edge's `out` for a body
  // facing out over it, and its left toward +X, along the edge's `along`.
  function lain(region: AutoMovieHumanoidRegion): IAutoMovieVector3 {
    const at: IAutoMovieVector3 = surface(region);
    return AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        { x: scene.grip.x, y: scene.lip.y + at.y - low, z: scene.grip.z },
        AutoMovieEngineVector3.scale(scene.out, at.z - palm.z),
      ),
      AutoMovieEngineVector3.scale(scene.along, at.x - palm.x),
    );
  }
  // The free hand braces on the top where the reaching pose lays it beside
  // the head, prone and through the haul.
  const shoulder: IAutoMovieVector3 = surface("palmLeft");
  const under: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(
      { x: scene.grip.x, y: scene.lip.y, z: scene.grip.z },
      AutoMovieEngineVector3.scale(scene.out, shoulder.z - palm.z),
    ),
    AutoMovieEngineVector3.scale(scene.along, shoulder.x - palm.x),
  );
  // A brace that would lie out over the lip is drawn back a hand's length
  // behind it.
  const past: number =
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(under, scene.lip),
      scene.out,
    ) + measure.hand;
  const brace: IPlace = bear(
    "leftHand",
    "brace",
    past > 0
      ? AutoMovieEngineVector3.subtract(
          under,
          AutoMovieEngineVector3.scale(scene.out, past),
        )
      : under,
  );
  const prone: IPlace[] = [
    bear("front", "chest", lain("abdomen")),
    bear("leftKnee", "leftKneeProne", lain("kneeLeft")),
    bear("rightKnee", "rightKneeProne", lain("kneeRight")),
    grip("catch", scene.grip),
  ];
  const placed: IPlacedStance[] = [
    {
      contacts: feet,
      duration: 0.3,
      event: "stand",
      prefer: GET_UP_POSES.stood,
    },
    {
      contacts: [
        ...knees(kneelAt),
        bear("leftHand", "handL", back(0.2, BRACE)),
        bear("rightHand", "handR", back(0.2, -BRACE)),
      ],
      duration: scene.release / 2 - 0.15,
      event: "down",
    },
    {
      contacts: prone,
      duration: scene.release / 2 - 0.15,
      event: "reach",
      prefer: REACHING,
      // Prone, the free hand lets go of the top and rests as the lying pose
      // lays it: braced on the top it would drag the trunk off its front.
      free: ["leftHand"],
    },
    {
      contacts: prone,
      duration: scene.haul - scene.release,
      event: "catch",
      prefer: REACHING,
    },
  ];
  if (scene.holds) {
    const half: number = (scene.kneel - scene.haul) / 2;
    placed.push(
      {
        contacts: [
          ...knees(0.7),
          brace,
          grip("haulMid", scene.gripAt(scene.haul + half)),
        ],
        duration: half,
        event: "haul",
        // Hauling, the trunk rises off the top onto the knees.
        free: ["front"],
      },
      {
        contacts: [
          ...knees(kneelAt),
          brace,
          grip("haulTop", scene.gripAt(scene.kneel)),
        ],
        duration: half,
        event: "hauled",
      },
      {
        contacts: knees(kneelAt),
        duration: scene.end - scene.kneel,
        event: "kneel",
        prefer: GET_UP_POSES.halfKneel,
      },
    );
  }
  const stances: IAutoMovieMotionHumanSupport.IStance[] = placed.map(
    ({ contacts, ...stance }: IPlacedStance): IAutoMovieMotionHumanSupport.IStance => ({
      ...stance,
      contacts: contacts.map((place: IPlace) => place.contact),
    }),
  );
  // The staged points the contacts name, in the order the stances list them.
  const staged: IStaged[] = placed.flatMap((stance: IPlacedStance): IStaged[] =>
    stance.contacts.map((place: IPlace): IStaged => place.staged),
  );
  function latest(key: string | undefined): IStaged | undefined {
    let found: IStaged | undefined;
    for (const one of staged) if (one.key === key) found = one;
    return found;
  }
  function prepareAim(
    reference: IAutoMovieMotionTarget,
  ): ReturnType<typeof context.prepareAim> {
    const known: IStaged | undefined =
      reference.kind === "prop" && reference.subject === p.ledge
        ? latest(reference.point)
        : undefined;
    return known === undefined
      ? context.prepareAim(reference)
      : (): ReturnType<ReturnType<typeof context.prepareAim>> => ({ success: true, value: known });
  }
  const result: ReturnType<typeof planSupport> = planSupport({
    ...context,
    params: { stances },
    prepareAim,
  });
  if (!result.success) return result;
  const plan: IAutoMovieMotionHumanActionPlan = result.value;

  // The shared grip: the right hand on the scene's grip path from the catch to the haul's end.
  const span: number = plan.end;
  const elbow: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.scale(scene.out, -0.2),
    {
      x: 0,
      y: 0.25,
      z: 0,
    },
  );
  const posture: IAutoMovieMotionHumanActionPlan["posture"] = (
    t,
    projection,
    evaluation,
  ): IAutoMovieMotionHumanPosture => {
    const shown: IAutoMovieMotionHumanPosture = plan.posture(
      t,
      projection,
      evaluation,
    );
    if (!scene.holds || t < scene.caught || t >= scene.kneel) return shown;
    const point: IAutoMovieVector3 = scene.gripAt(t);
    // The support's own arm goal carried onto the shared grip, its bend moved
    // with it, so the elbow keeps the side the support's trajectory gave it.
    const own: IAutoMovieHumanLimbGoal | undefined = shown.limbs.rightArm;
    return {
      ...shown,
      limbs: {
        ...shown.limbs,
        rightArm:
          own === undefined || own.on !== undefined
            ? { point, bend: AutoMovieEngineVector3.add(point, elbow) }
            : {
                ...own,
                point,
                bend: AutoMovieEngineVector3.add(
                  own.bend,
                  AutoMovieEngineVector3.subtract(point, own.point),
                ),
              },
      },
    };
  };
  const ratio = (t: number): number => Math.min(1, t / span);
  const contacts: IAutoMovieMotionHumanContactWindow[] = plan.contacts.filter(
    (window: IAutoMovieMotionHumanContactWindow): boolean =>
      !(window.part === "rightHand" && window.kind === "grip"),
  );
  if (scene.holds)
    contacts.push({
      part: "rightHand",
      kind: "grip",
      support: { kind: "person", subject: p.partner, bone: "rightHand" },
      start: ratio(scene.caught),
      end: ratio(scene.kneel),
    });
  return { ...result, value: { ...plan, posture, contacts, base: { kind: "kneeling" } } };
}

/**
 * A support contact and the staged point it names.
 */
interface IPlace {
  contact: IAutoMovieMotionHumanSupport.IContact;
  staged: IStaged;
}

/**
 * A support stance whose contacts still carry their staged points.
 */
type IPlacedStance = Omit<IAutoMovieMotionHumanSupport.IStance, "contacts"> & {
  contacts: IPlace[];
};

/**
 * A staged point on the ledge's top: its world point and its normal.
 */
interface IStaged {
  key: string;
  /**
   * World metres.
   */
  point: IAutoMovieVector3;

  /**
   * Outward normal.
   */
  normal: IAutoMovieVector3;
}

/**
 * The knees' half spacing across the edge, metres (provisional).
 */
const KNEES: number = 0.12;

/**
 * Lying prone reaching over the lip: the right arm hanging straight down to the
 * grip, the elbow nearly straight, the left arm resting along the body, out
 * clear of the hips (provisional angles, degrees).
 */
const REACHING: IAutoMovieMotionHumanLieDown.IPose = {
  ...LIE_DOWN_POSES.prone,
  joints: {
    ...LIE_DOWN_POSES.prone.joints,
    rightUpperArm: [90, 0, 0],
    rightLowerArm: [10, 0, 0],
    leftUpperArm: [0, 25, 0],
  },
};

/**
 * The free hand's place along the edge from the grip, metres (provisional: a
 * shoulder's width).
 */
const BRACE: number = 0.3;
