import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieHumanEffectorPointLimit,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanLimbReference,
  IAutoMovieJointPose,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmCarry,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanHeldUse,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { humanArmPlannedPlanned } from "../arm-pose-planning/humanArmPlannedPlanned";
import { humanArmPlannedTogether } from "../arm-pose-planning/humanArmPlannedTogether";
import { humanArmCarryCarried } from "../arm-trajectory/humanArmCarryCarried";
import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { group as autoMovieMotionHumanAuditTangleModelGroup } from "../body-kinematics/auto-movie-motion-human-audit-tangle-model/group";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { preparePose as autoMovieMotionHumanAuditTanglePreparePose } from "../collider-audit/auto-movie-motion-human-audit-tangle/preparePose";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { prepareHumanGraspReachAround } from "../grasp/prepareHumanGraspReachAround";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanLimbReference } from "../mobility-aids/crutches/prepareHumanLimbReference";
import { prepareHumanGripFingers } from "../partner-exchange/prepareHumanGripFingers";
import { motionClock } from "../phase-clock/motionClock";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import type { IHeldSupportMaterial } from "./IHeldSupportMaterial";
import { iterateHeldSupportStations } from "./iterateHeldSupportStations";
import { readHeldSupportHandMaterial } from "./readHeldSupportHandMaterial";
import { readHeldSupportMaterial } from "./readHeldSupportMaterial";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan the support grip while the primary arm holds a tool at its use.
 *
 * The lead arm is already solved and its displayed wrist carries the tool. The
 * support fits the authored handle on that real pose, closes the digits on the
 * tool and ranks the clear poses by their contact clearance. Its selected grip
 * rides the tool while the support approaches and returns on its own span, with
 * the lead arm included in the support's arm clearance.
 * Parameter props: The held tool, support handle, action clock, solved lead and the
 * support interval.
 * Returns: The support arm and fingers, with the actual contact window on the
 * arm.
 * When the tool is not held, the handle is absent, or
 * its support cannot be fitted or moved there within the physical bounds.
 */
export function planHumanHeldSupport(
  props: Omit<
    IAutoMovieMotionHumanHeldUse.ISecondProps,
    PlanHumanHeldSupportProps
  > &
    IPlanHumanHeldSupportProps,
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive[], IAutoMovieMotionError, null> {
  const { context, clock, lead, span } = props;
  const body: IAutoMovieMotionHumanBody = context.body;
  const other: AutoMovieHumanSide = props.side === "right" ? "left" : "right";
  const leadBone: AutoMovieHumanoidBone = `${props.side}Hand`;
  const requested: readonly AutoMovieHumanoidBone[] = [leadBone];
  const readLead: IHumanPoseBones = preparePoseBones(body, requested);
  const carriedGrip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    props.side,
    props.prop,
  );
  if (!carriedGrip.success) return carriedGrip;
  const held: IAutoMovieMotionHumanHeld.IHeld = carriedGrip.value;
  const socket: IAutoMovieVector3 = humanHandPrepareOffset(
    body,
    props.side,
    "grip",
  )().point;
  const placeBones: IHumanPoseBones = preparePoseBones(body);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const prop: ReturnType<typeof context.prop>["prop"] = context.prop(
    props.prop,
  ).prop;
  const handle: IAutoMovieAffordance | undefined = prop.affordances?.find(({ id }: IAutoMovieAffordance): boolean => id === props.handle);
  const grasp: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(prop, handle ?? props.handle, context.offset + span.ready);
  if (!grasp.success) return grasp;
  const length: number = handle?.length ?? 0;
  const placed: ReturnType<typeof prepareHumanGraspHand> =
    prepareHumanGraspHand(body, other);
  const palm: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    other,
    "palm",
    "flat",
  )();
  const limits: IAutoMovieHumanEffectorPointLimit[] = [
    { x: 0, y: 0, z: 0 },
    AutoMovieEngineVector3.add(
      palm.point,
      AutoMovieEngineVector3.scale(
        palm.forward,
        AutoMovieEngineVector3.length(palm.point),
      ),
    ),
  ].map(
    (contact: IAutoMovieVector3): IAutoMovieHumanEffectorPointLimit => ({
      contact,
      bound: AutoMovieEngineFilmTolerance.SELF,
    }),
  );
  const carried: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    socket,
    held.frame.position,
  );
  function tool(hand: IAutoMovieResolvedBone): IAutoMovieRigidTransform {
    return {
      position: AutoMovieEngineVector3.add(
        hand.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, carried),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          hand.worldRotation,
          held.frame.rotation,
        ),
      ),
    };
  }
  const at: IAutoMovieMotionHumanPosture = lead.posture(span.ready);
  const presented: IAutoMoviePose = resolve(at).pose;
  const visible: IAutoMovieResolvedBones = placeBones(presented);
  const wrist: IAutoMovieResolvedBone =
    visible[AutoMovieEngineBoneIndex[leadBone]]!;
  const presentedTool: IAutoMovieRigidTransform = tool(wrist);
  const used: IAutoMovieMotionHumanGrasp.ITarget = grasp.value.at(presentedTool);
  const holding: IHeldSupportMaterial[] = readHeldSupportHandMaterial(
    body,
    visible,
    leadBone,
  );

  // Reach each candidate on the actual presented posture. Close and admit
  // only what the fitted wrist does with this handle and the leading hand.
  const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    body,
    other,
  )(at);
  function goal(
    around: ReturnType<typeof prepareHumanGraspReachAround>,
    turn: number,
    tilt: number,
  ): IAutoMovieMotionHumanHand.IWrist {
    return placed(around(turn), tilt);
  }
  const limb: PlanHumanHeldSupportLimb = `${other}Arm`;
  const referenceOf: ReturnType<typeof prepareHumanLimbReference> =
    prepareHumanLimbReference(limb);
  const close: ReturnType<typeof prepareCloseHumanGrip> =
    prepareCloseHumanGrip(body, other, used.grip);
  const tangle: ReturnType<typeof autoMovieMotionHumanAuditTanglePreparePose> =
    autoMovieMotionHumanAuditTanglePreparePose(body);
  const supportBone: AutoMovieHumanoidBone = `${other}Hand`;
  const supportUpper: AutoMovieHumanoidBone = `${other}UpperArm`;
  const supportLower: AutoMovieHumanoidBone = `${other}LowerArm`;
  function supportArm(bone: string): boolean {
    return (
      bone === supportBone || bone === supportUpper || bone === supportLower
    );
  }
  // A digit of the support hand, which its closure moves.
  function supportDigit(bone: string): boolean {
    return (
      bone !== supportBone &&
      autoMovieMotionHumanAuditTangleModelGroup(
        bone as AutoMovieHumanoidBone,
      ) === supportBone
    );
  }
  const demand: readonly AutoMovieHumanoidBone[] = [supportBone];
  const supportFit: IHumanPoseBones = preparePoseBones(body, demand);
  function palmPoint(
    hand: IAutoMovieMotionHumanHand.IWrist,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      hand.point,
      AutoMovieEngineQuaternion.rotateVector(hand.rotation, palm.point),
    );
  }
  let selected: IPlanHumanHeldSupportSelected | undefined;
  for (const { grip, station, tilt, turns } of iterateHeldSupportStations(
    used,
    length,
  )) {
    if (selected !== undefined && selected.station !== station) break;
    const around: ReturnType<typeof prepareHumanGraspReachAround> =
      prepareHumanGraspReachAround(grip);
    for (const turn of turns) {
      const target: IAutoMovieMotionHumanHand.IWrist = goal(around, turn, tilt);
      const arm: IAutoMovieHumanLimbGoal = {
        ...target,
        bend,
        contact: palm.point,
        elbow: "strain",
      };
      const pose: IAutoMoviePose = resolve({
        ...at,
        limbs:
          other === "left"
            ? { ...at.limbs, leftArm: arm }
            : { ...at.limbs, rightArm: arm },
      }).pose;
      const shown: IAutoMovieResolvedBone =
        supportFit(pose)[AutoMovieEngineBoneIndex[supportBone]]!;
      const reached: IAutoMovieMotionHumanHand.IWrist = {
        point: shown.worldPosition,
        rotation: shown.worldRotation,
      };
      const gap: number = AutoMovieEngineVector3.distance(
        palmPoint(reached),
        palmPoint(target),
      );
      if (gap > AutoMovieEngineFilmTolerance.SELF) continue;

      // The arm's own segments (the palm, the forearm and the upper arm) lie
      // where the fit placed them whatever the digits close to, so an arm
      // already passing into the body is refused here, before its digits are
      // closed, exactly as the whole reading below would refuse it. GraspIt
      // orders its search the same way: a placed hand failing the collision
      // test is rejected before its closure and quality are computed
      // (`SearchEnergy::analyzeState`, graspit 83a6d4c,
      // src/EGPlanner/energy/searchEnergy.cpp).
      const shownBones: IAutoMovieResolvedBones = placeBones(pose);
      if (
        tangle(shownBones).some(
          (pair): boolean =>
            pair.depth > AutoMovieEngineFilmTolerance.SELF &&
            ((supportArm(pair.a) && !supportDigit(pair.b)) ||
              (supportArm(pair.b) && !supportDigit(pair.a))),
        )
      )
        continue;
      const miss: number =
        AutoMovieEngineVector3.distance(reached.point, target.point) +
        ((AutoMovieEngineQuaternion.angle(reached.rotation, target.rotation) *
          Math.PI) /
          180) *
          body.measure.hand;

      const closed: IAutoMovieMotionHumanPosture["joints"] = close(
        reached,
        grip.colliders,
      ).joints;
      const posed: IAutoMoviePose = {
        skeleton: body.skeleton.id,
        root: null,
        joints: Object.entries(closed).map(
          ([bone, angle]): IAutoMovieJointPose => ({
            bone: bone as AutoMovieHumanoidBone,
            flexion: angle[0],
            abduction: angle[1],
            twist: angle[2],
          }),
        ),
      };
      const support: IHeldSupportMaterial[] = readHeldSupportMaterial(
        body,
        posed,
        other,
      )(reached);
      // The reserve is the lesser of the grip's separation from the holding
      // hand and its tool gap's margin. A candidate whose reserve falls below
      // the bar (none, or the selected reserve) is refused whatever the other
      // term reads, so the cheaper tool gap is read first and the separation
      // stops at the first pair below the bar.
      const bar: number = selected === undefined ? 0 : selected.reserve;
      let toolGap: number = Infinity;
      for (const a of support)
        for (const b of used.colliders)
          toolGap = Math.min(
            toolGap,
            AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
              a.shape,
              b.shape,
            )(a.pose, b.frame),
          );
      let reserve: number =
        AutoMovieEngineFilmTolerance.SELF - Math.abs(toolGap);
      if (reserve < bar) continue;
      for (const a of support) {
        for (const b of holding) {
          reserve = Math.min(
            reserve,
            AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
              a.shape,
              b.shape,
            )(a.pose, b.pose),
          );
          if (reserve < bar) break;
        }
        if (reserve < bar) break;
      }
      if (
        reserve < bar ||
        (selected !== undefined &&
          reserve === selected.reserve &&
          miss >= selected.miss)
      )
        continue;

      // The placed candidate's arm also has to clear the available trunk,
      // head and opposite arm; clearance of the two grips alone is too local.
      const closedPose: IAutoMoviePose = {
        ...pose,
        joints: [
          ...pose.joints.filter(
            (joint: IAutoMovieJointPose): boolean =>
              joint.bone === supportBone ||
              autoMovieMotionHumanAuditTangleModelGroup(joint.bone) !==
                supportBone,
          ),
          ...posed.joints,
        ],
      };
      const issues = tangle(placeBones(closedPose)).filter(
        (pair) =>
          supportArm(autoMovieMotionHumanAuditTangleModelGroup(pair.a)) ||
          supportArm(autoMovieMotionHumanAuditTangleModelGroup(pair.b)),
      );
      if (
        issues.some(
          (pair): boolean => pair.depth > AutoMovieEngineFilmTolerance.SELF,
        )
      )
        continue;
      selected = {
        wrist: reached,
        reference: referenceOf(pose),
        miss,
        station,
        reserve,
        digits: closed,
      };
    }
  }
  if (selected === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "handle",
      value: props.handle,
      reason:
        "the supporting hand cannot grip this handle with the holding hand clear",
      fix: "choose a support handle that leaves room for both hands",
    }, context.offset + span.ready);

  // The admitted grip rides the camera from the actual wrist where its
  // fingers closed. No other wrist attitude is solved during the hold.
  const chosen = selected;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    presentedTool.rotation,
  );
  const relative: IAutoMovieMotionHumanHand.IWrist = {
    point: AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(
        chosen.wrist.point,
        presentedTool.position,
      ),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(
      inverse,
      chosen.wrist.rotation,
    ),
  };
  const fingers: ReturnType<typeof prepareHumanShapeBlend> =
    prepareHumanShapeBlend(
      prepareHumanGripFingers(other)(context.entry.pose),
      selected.digits,
    );
  const hint: IAutoMovieVector3 = prepareHumanFrameLocal({
    origin: at.root,
    yaw: at.yaw,
  })(bend);
  const gesture: IAutoMovieMotionClock = motionClock(clock.end, [
    { name: "supportStart", time: span.start },
    { name: "supportReady", time: span.ready },
    { name: "supportRelax", time: span.relax },
    { name: "supportEnd", time: span.end },
  ]);
  const weight: (t: number) => number = gesture.envelope(
    ["supportStart", "supportReady"],
    ["supportRelax", "supportEnd"],
  );
  const digits: IAutoMovieMotionHumanPrimitive = {
    channels: [`${other}Hand`],
    reads: [`${other}Hand`],
    start: span.start,
    end: span.end,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      time: number,
    ): IAutoMovieMotionHumanPosture => ({
      ...posture,
      joints: { ...posture.joints, ...fingers(weight(time)) },
    }),
  };
  const group: IAutoMovieMotionHumanArmPlanned.ITogether =
    humanArmPlannedTogether(context.handover, true, context.tempo);
  const carry: IAutoMovieMotionHumanArmCarry.ICarry = {
    body,
    side: other,
    start: span.start,
    end: span.end,
    rest: prepareHumanArmAnglesAngles(other)(context.entry.pose),
    weight,
    span,
    together: group,
    goal: (posture, _seconds): IAutoMovieHumanLimbGoal => {
      const shown: IAutoMoviePose = resolve(posture).pose;
      const frame: IAutoMovieRigidTransform = tool(
        readLead(shown)[AutoMovieEngineBoneIndex[leadBone]]!,
      );
      return {
        point: AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(
            frame.rotation,
            relative.point,
          ),
        ),
        rotation: AutoMovieEngineQuaternion.multiply(
          frame.rotation,
          relative.rotation,
        ),
        contact: palm.point,
        limits,
        bend: prepareHumanFramePoint({
          origin: posture.root,
          yaw: posture.yaw,
        })(hint),
        elbow: "strain",
        reference: chosen.reference,
      };
    },
  };
  const prepared: ReturnType<typeof humanArmPlannedPlanned> = humanArmPlannedPlanned(
    body,
    span,
    [carry],
    (t, projection, evaluation): IAutoMovieMotionHumanPosture =>
      digits.write(lead.posture(t, projection, evaluation), t),
    group,
  );
  if (!prepared.success) return prepared;
  const arm: ReturnType<typeof humanArmCarryCarried> = humanArmCarryCarried(carry, undefined, undefined, () => prepared.value[0]!);
  const value: IAutoMovieMotionHumanPrimitive[] = [
    digits,
    {
      ...arm,
      contacts: [
        {
          part: `${other}Hand`,
          kind: "grip",
          start: span.ready / clock.end,
          end: span.relax / clock.end,
          support: { kind: "prop", subject: props.prop },
        },
      ],
    },
  ];
  return { ...prepared, value };
}

/**
 * The record of `IPlanHumanHeldSupportSelected`'s site.
 */
type IPlanHumanHeldSupportSelected = {
  wrist: IAutoMovieMotionHumanHand.IWrist;
  reference: IAutoMovieHumanLimbReference;
  miss: number;
  station: number;
  reserve: number;
  digits: IAutoMovieMotionHumanPosture["joints"];
};

/**
 * The alternatives of `PlanHumanHeldSupportLimb`'s site.
 */
type PlanHumanHeldSupportLimb = "leftArm" | "rightArm";

/**
 * The record of `IPlanHumanHeldSupportProps`'s site.
 */
type IPlanHumanHeldSupportProps = {
  context: IAutoMovieMotionHumanActionContext;
  lead: IAutoMovieMotionHumanActionPlan;
  span: IAutoMovieMotionHumanArmPlanned.ISpan;
};

/**
 * The alternatives of `PlanHumanHeldSupportProps`'s site.
 */
type PlanHumanHeldSupportProps = "context" | "key" | "goal" | "weight";
