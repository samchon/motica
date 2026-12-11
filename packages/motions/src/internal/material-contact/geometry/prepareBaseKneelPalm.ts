import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHandFrame } from "../../../authoring/AutoMovieMotionHumanHandFrame";
import { AutoMovieMotionHumanReach } from "../../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { HUMAN_ARM_CLEARANCE_DIGITS } from "../../arm-clearance/HumanArmClearance";
import { prepareHandReach } from "../../body-kinematics/prepareHandReach";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanStanceObservation } from "../../foot-support/prepareReadHumanStanceObservation";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import type { IBaseFootSupports } from "../../phase-clock/IBaseFootSupports";
import { prepareHumanReachTrajectoryArmResult } from "../../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import {
  prepareHumanTrunkPoseHingeWithin,
} from "../../trunk-pose/prepareHumanTrunkPoseHingeWithin";
import { prepareHumanTrunkPoseLean } from "../../trunk-pose/prepareHumanTrunkPoseLean";
import { ATTITUDE } from "./ATTITUDE";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import { LEGS } from "./LEGS";
import { prepareGroundPoint } from "./prepareGroundPoint";
import { prepareHumanMaterialContactBody } from "./prepareHumanMaterialContactBody";
import { prepareHumanMaterialContactPoint } from "./prepareHumanMaterialContactPoint";

/**
 * Land one palm from the stationary two-knee stance.
 *
 * Stage the fixed world support and the hip hinge before fitting the arm.
 * The arm solver follows the posed-chain, world-goal ordering of ozz-animation
 * (MIT), 744eb9d99f606eda849acb0b1204f7a3dc20bca1,
 * samples/two_bone_ik/sample_two_bone_ik.cc. No upstream code is copied.
 */
export function prepareBaseKneelPalm<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IKneelDown<Instant>,
  pad: IAutoMovieMotionHumanBase.IKneelDownPalm<Instant>,
  rested: number,
  supports: IBaseFootSupports,
): IAutoMovieResult<
  (descent: IAutoMovieMotionHumanPreparedPart) => IAutoMovieResult<
    IAutoMovieMotionHumanPreparedPart,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanPreparedPart
  >,
  IAutoMovieMotionError,
  null
> {
  const { body } = context;
  const { phases } = props;
  const { side } = pad;
  const arrival: number = phases.time(pad.arrival);
  const end: number = phases.end;
  if (arrival <= rested || end <= arrival)
    return refusal("parameter", "palm.arrival", arrival,
      "the palm needs an approach after the second knee and time to bear",
      "put palm.arrival after times.settled and before the end of the phases");
  if (props.knees !== "both" || context.carrier !== undefined ||
      supports.left.kind !== "ground" || supports.right.kind !== "ground" ||
      (supports.left.height ?? 0) !== (supports.right.height ?? 0))
    return refusal("affordance", "hands", props.knees,
      "a floor palm needs two landed knees and feet on one stationary ground plane",
      "use both knees on stationary level ground");
  const height: number = supports.left.height ?? 0;
  const prop = readHumanFrameProp(context, pad.prop);
  if (context.entry.holds[side] !== undefined ||
      prop?.prop.fixed !== true || prop.restsThrough?.(context.offset + end) !== true)
    return refusal("affordance", "palm", pad,
      "the palm needs a free hand and a fixture proven stationary through the hold",
      "free the hand and name a fixed floor fixture");
  const opening: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareFace>> =
    AutoMovieMotionHumanFrame.prepareFace(context, pad)(arrival);
  if (!opening.success) return opening;
  const received: IAutoMovieMotionHumanFrame.IFace | null = opening.value;
  if (received === null || AutoMovieEngineMath.prepareConvexHull2D()(received.outline).length < 3)
    return withContactWarnings(refusal("affordance", "palm.site", pad.site,
      "the palm site has no finite receiving face",
      "give the surface a finite outline or positive width and depth"), opening);
  const face: IAutoMovieMotionHumanFrame.IFace = received;
  const normal: IAutoMovieVector3 =
    AutoMovieEngineQuaternion.rotateVector(
      face.frame.rotation,
      HUMAN_MATERIAL_CONTACT_NORMAL,
    );
  if (normal.y < Math.cos(ATTITUDE) ||
      Math.abs(face.frame.position.y - height) > AutoMovieEngineFilmTolerance.RIGID ||
      face.outline.some((point): boolean => Math.abs(
        face.frame.position.y +
        AutoMovieEngineQuaternion.rotateVectorY(face.frame.rotation, point) - height,
      ) > AutoMovieEngineFilmTolerance.RIGID))
    return withContactWarnings(refusal("affordance", "palm.site", pad.site,
      "the palm needs a finite upward face flush with the kneeling ground",
      "place the entire palm face on the ground plane"), opening);

  const hand: "leftHand" | "rightHand" = `${side}Hand`;
  const fingers: AutoMovieHumanoidBone[] = body.colliders.bones.filter(
    (bone): boolean => bone.startsWith(side) && HUMAN_ARM_CLEARANCE_DIGITS.test(bone),
  );
  const identity = AutoMovieEngineQuaternion.identity();
  const offset = humanHandPrepareOffset(body, side, "palm", "flat")();
  const reach = prepareHandReach(body, side, "palm", "flat")(
    context.entry.posture,
  );
  const standoff: number = Math.max(0, reach(identity, offset.normal));
  const target: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: {
      position: AutoMovieEngineVector3.add(
        face.frame.position,
        AutoMovieEngineVector3.scale(normal, standoff),
      ),
      rotation: face.frame.rotation,
    },
  };
  const goal: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side, surface: "palm" },
    target,
    align: "contact",
    freedom: {
      type: "slab",
      normal: AutoMovieEngineVector3.normalize(offset.normal),
    },
  };
  const facePoint = prepareHumanMaterialContactPoint(face);
  const faceQuery = AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
    { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    face.outline,
  );
  const binding: ReturnType<typeof prepareHumanMaterialContactBody> =
    prepareHumanMaterialContactBody(body, [hand], faceQuery);
  if (!binding.success) return withContactWarnings(binding, opening);
  const palmMaterial: typeof binding.value = binding.value;
  const palmGround = prepareGroundPoint(body, [hand, ...fingers]);
  const palmFrame = AutoMovieMotionHumanHandFrame.prepareOf(
    body,
    side,
    "palm",
    "flat",
  );
  const show = AutoMovieMotionHumanPosture.prepareDisplay(
    body,
    context.entry.pose,
  );
  const bones = preparePoseBones(body);
  const ground = LEGS.map((bone) =>
    prepareGroundPoint(
      body,
      bone === "leftFoot"
        ? [bone, "leftToes"]
        : bone === "rightFoot"
          ? [bone, "rightToes"]
          : [bone],
    ),
  );
  const centre = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
    body.massModel,
  );
  const lean = prepareHumanTrunkPoseLean(body);
  const hinge: ReturnType<typeof prepareHumanTrunkPoseHingeWithin> = prepareHumanTrunkPoseHingeWithin(
    body,
    [side],
    context.subject,
    "palm.site",
  );
  const margin = AutoMovieMotionHumanDefaults.number(context, {
    key: "reach.margin",
  });
  const { upperArm, forearm } = body.measure;
  const reachWithBend: number = Math.sqrt(
    upperArm ** 2 + forearm ** 2 +
    2 * upperArm * forearm * Math.cos(margin.value * Math.PI / 180),
  );
  const ease = AutoMovieEngineMotionSampling.prepareMinimumJerk().share;

  return withContactWarnings({ ...binding, value: place }, opening);

  function place(
    descent: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart> {
    if (!LEGS.every((bone): boolean => descent.contacts.some((window): boolean =>
      window.part === bone && window.end === 1 && window.start <= rested / end &&
      (bone.endsWith("Foot") ? window.kind === "plant" : window.kind === "bear" && window.material !== undefined),
    )))
      return retain(refusal("base", "palm", pad,
        "the descent has no uninterrupted bearing on both knees and feet from the join",
        "place both knees and feet where they retain ground contact"));

    const stance = AutoMovieMotionHumanAuthoring.over(context, [descent]);
    const planted: ReturnType<ReturnType<typeof prepareReadHumanStanceObservation>> =
      prepareReadHumanStanceObservation(stance)(rested);
    if (!planted.success) return retain(planted);
    const opening: IAutoMovieMotionHumanPosture = planted.value;
    const openingPose: IAutoMoviePose = show({ ...opening, limbs: {} });
    const trajectory: ReturnType<typeof prepareHumanReachTrajectoryArmResult> = withContactWarnings(prepareHumanReachTrajectoryArmResult(context, {
      side, goal, shape: "flat", opening: arrival, contact: arrival, back: 0,
      uses: [], variations: [],
    }), planted);
    if (!trajectory.success) return retain(trajectory);
    const wrist: IAutoMovieHumanLimbGoal = trajectory.value(opening, arrival);
    const bent: ReturnType<ReturnType<typeof hinge>> = hinge(opening)([
      {
        side,
        point: wrist.point,
        rotation: wrist.rotation!,
        reach: reachWithBend,
      },
    ], context.offset + arrival);
    if (!bent.success) return retain(withContactWarnings(bent, trajectory));
    const angle: number = bent.value;

    // Keep the hip axis fixed through the arc. A linear root translation
    // would move that axis between the keys and shift the knee chain.
    function withHinge(
      read: IAutoMovieMotionHumanPreparedPosture["read"],
    ): IAutoMovieMotionHumanPreparedPosture["read"] {
      return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
        const posture: IAutoMovieMotionHumanPosture = read(
          t,
          projection,
          evaluation,
        );
        return t <= rested
          ? posture
          : lean(posture, angle * ease((t - rested) / (arrival - rested)));
      };
    }
    const tipped: IAutoMovieMotionHumanPreparedPart = {
      ...descent,
      tracks: descent.tracks.map((track): IAutoMovieMotionHumanPreparedTrack =>
        track.type !== "posture" ? track : {
          ...track,
          still: { start: arrival, end },
          legsStill: { start: arrival, end },
          read: withHinge(track.read),
          ...(track.prepareRead === undefined ? {} : {
            prepareRead: (channels: readonly AutoMovieMotionHumanChannel[]) =>
              withHinge(track.prepareRead!(channels)),
          }),
        },
      ),
    };
    const arm: ReturnType<typeof AutoMovieMotionHumanReach.arm> = withContactWarnings(AutoMovieMotionHumanReach.arm(
      AutoMovieMotionHumanAuthoring.over(
        {
          ...context,
          entry: { ...context.entry, pose: openingPose, posture: opening },
        },
        [tipped],
      ),
      {
        phases,
        side,
        shape: "flat",
        start: props.times.settled,
        recourse: [],
        stages: [{ type: "goal", goal, start: pad.arrival, touch: true }],
      },
    ), trajectory, bent);
    if (!arm.success) return retain(arm);
    const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> = withContactWarnings(prepareHumanBeneathObservation(
      AutoMovieMotionHumanAuthoring.over(context, [tipped, arm.value]),
    )(arrival), arm);
    if (!observed.success) return retain(observed);
    const held: IAutoMovieMotionHumanPosture = observed.value;
    const shown: IAutoMovieResolvedBones = bones(show(held));
    const before: IAutoMovieResolvedBones = bones(openingPose);
    const feetAndKnees: IAutoMovieVector3[] = [];
    for (const [index, bone] of LEGS.entries()) {
      const id: number = AutoMovieEngineBoneIndex[bone];
      const entered: IAutoMovieResolvedBone = before[id]!;
      const placed: IAutoMovieResolvedBone = shown[id]!;
      const bearing: IAutoMovieVector3 | undefined = ground[index]!(shown);
      const clearance: number = (bearing?.y ?? Infinity) - height;
      if (bearing === undefined || Math.abs(clearance) > AutoMovieEngineFilmTolerance.SITE ||
          AutoMovieEngineVector3.distance(entered.worldPosition, placed.worldPosition) >
            AutoMovieEngineFilmTolerance.SLIP ||
          AutoMovieEngineQuaternion.angle(entered.worldRotation, placed.worldRotation) > ATTITUDE)
        return retain(refusal("base", "palm", { bone, clearance },
          "the palm hinge loses a retained knee or foot",
          "place the palm where the trunk can reach without moving its knee or foot supports", placed.worldPosition), observed.warnings);
      feetAndKnees.push(bearing);
    }
    const flat = palmFrame(shown);
    const site = facePoint(flat.point);
    const material = palmMaterial(shown, face.frame);
    const lowest: number = (palmGround(shown)?.y ?? -Infinity) - height;
    if (site === undefined || AutoMovieEngineVector3.length(site.point) > AutoMovieEngineFilmTolerance.SITE ||
        AutoMovieEngineVector3.dot(flat.normal, normal) > -Math.cos(ATTITUDE) ||
        material === undefined || Math.abs(material.clearance) > AutoMovieEngineFilmTolerance.SITE ||
        lowest < -AutoMovieEngineFilmTolerance.RIGID)
      return retain(refusal("reach", "palm.site", {
        site: pad.site, gap: site === undefined ? undefined : AutoMovieEngineVector3.length(site.point),
        palm: material?.clearance, exterior: lowest,
      }, "the displayed palm does not land flat within its finite site",
      "place and face the pad where the palm and fingers can lie above the floor", flat.point), observed.warnings);

    const supportPoints: readonly IAutoMovieVector3[] = [...feetAndKnees, ...(material.patch ?? [material.point]).map(
      (point): IAutoMovieVector3 => AutoMovieEngineVector3.add(
        face.frame.position,
        AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, point),
      ),
    )];
    const balanceCentre: IAutoMovieVector3 = centre(shown);
    const balanceMargin: number =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMargin(supportPoints)(
        balanceCentre,
      );
    if (balanceMargin < 0)
      return retain(refusal("base", "palm", balanceMargin,
        "the displayed centre of mass lies outside the retained supports by the signed margin in metres",
        "place a floor face where the kneeling body balances over its knees, feet and palm", balanceCentre), observed.warnings);

    const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
      tipped,
      arm.value,
      prepareHumanPart({
        events: [{ name: "palmContact", time: arrival }],
        contacts: [
          {
            part: hand,
            kind: "bear",
            start: arrival / end,
            end: 1,
            support: {
              kind: "prop",
              subject: pad.prop,
              point: pad.site,
              carries: false,
            },
            material,
          },
        ],
        claims: [
          {
            entity: pad.prop,
            site: pad.site,
            role: "grip",
            holder: { entity: context.subject, effector: hand },
            start: arrival,
            end: Infinity,
          },
        ],
        defaults: [margin.use],
      }),
    ]);
    return { ...observed, value };

    function retain(
      result: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
      warnings: readonly IAutoMovieMotionError[] = result.warnings ?? [],
    ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
      return { ...result, value: descent, ...(warnings.length === 0 ? {} : { warnings }) };
    }
  }

  function refusal(
    kind: "affordance" | "base" | "parameter" | "reach",
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
    point?: IAutoMovieVector3,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return humanValidationFailure(context, [{ kind, axis, value, reason, fix }], arrival, point);
  }
}
