import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanLongTool,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import type { HumanHandAxis } from "../hand-kinematics/HumanHandAxis";
import {
  prepareHumanHandAlignment,
} from "../hand-kinematics/prepareHumanHandAlignment";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import { selectHeldPropHand } from "../prop-custody/selectHeldPropHand";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import type { ILongToolStroke } from "./ILongToolStroke";
import type { ILongToolStrokePose } from "./ILongToolStrokePose";
import { admitHumanToolCycleCount } from "./admitHumanToolCycleCount";
import { BOW } from "./motion-human-long-tool/BOW";
import { REACH } from "./motion-human-long-tool/REACH";
import { REACH_LIMIT } from "./motion-human-long-tool/REACH_LIMIT";
import { SINK } from "./motion-human-long-tool/SINK";
import { prepareClosed } from "./motion-human-long-tool/prepareClosed";
import { prepareElbow } from "./motion-human-long-tool/prepareElbow";
import { prepareLongToolStroke } from "./prepareLongToolStroke";
import { prepareToolWorkPhase } from "./prepareToolWorkPhase";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/** Prepare both arms as one held tool trajectory over planted feet. */
export function motionHumanLongTool(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLongTool.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const { body, entry, params } = context;
  const count: ReturnType<typeof admitHumanToolCycleCount> = admitHumanToolCycleCount(context, params.count ?? 3);
  if (!count.success) return count;
  const cycles: number = count.value;
  const trail: AutoMovieHumanSide =
    params.hand ?? selectHeldPropHand(entry.holds, params.prop, undefined);
  const lead: AutoMovieHumanSide = trail === "left" ? "right" : "left";
  const yaw: number = entry.posture.yaw;
  const axes: (v: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanFramePoint({ origin: { x: 0, y: 0, z: 0 }, yaw });

  // The held tool: its face and line in the trailing hand's frame.
  const custody: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    trail,
    params.prop,
  );
  if (!custody.success) return custody;
  const working: ReturnType<ReturnType<typeof readHumanHeldPoint>> = readHumanHeldPoint(custody.value)("face", context.offset);
  if (!working.success) return working;
  const face: IAutoMovieMotionHumanHeld.IPointResult = working.value;
  const length: number = AutoMovieEngineVector3.length(face.point);
  const line: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    face.point,
    1 / length,
  );
  const align: (
    world: Pick<IAutoMovieMotionHumanHand.IFrame, HumanHandAxis>,
  ) => IAutoMovieQuaternion = prepareHumanHandAlignment({
    normal: line,
    forward: face.direction,
  });

  // The body where it stands.
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, [
    "hips",
    "chest",
    "leftUpperArm",
    "rightUpperArm",
  ])(entry.pose);
  const hips: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const leftShoulder: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
  const rightShoulder: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  const trailShoulder: IAutoMovieVector3 =
    trail === "left" ? leftShoulder : rightShoulder;
  const leadShoulder: IAutoMovieVector3 =
    trail === "left" ? rightShoulder : leftShoulder;
  const stroke: ILongToolStroke = prepareLongToolStroke({
    stroke: params.stroke,
    at: params.at,
    to: params.to,
    length,
    forward: axes({ x: 0, y: 0, z: 1 }),
    leadward: axes({ x: lead === "left" ? 1 : -1, y: 0, z: 0 }),
    chest: bones[AutoMovieEngineBoneIndex.chest]!.worldPosition,
    hips,
    trail: trailShoulder,
    lead: leadShoulder,
  });
  // The shoulder to the closed hand's grip: the arm and half the hand.
  const arm: number =
    body.measure.upperArm + body.measure.forearm + body.measure.hand / 2;
  // The trunk bows toward a low work point about the hips, which brings
  // the shoulder forward and down: the contact is reached from there.
  const down: number = Math.max(
    0,
    Math.min(1, (hips.y - params.at.y) / body.measure.hipHeight),
  );
  const bowed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    hips,
    AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.cross(
            { x: 0, y: 1, z: 0 },
            axes({ x: 0, y: 0, z: 1 }),
          ),
        ),
      )(BOW * down),
      AutoMovieEngineVector3.subtract(trailShoulder, hips),
    ),
  );
  const far: number = AutoMovieEngineVector3.distance(stroke.contact, bowed);
  if (far > REACH_LIMIT * arm)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "at",
      value: far,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: REACH_LIMIT * arm,
        unit: "m",
      },
      reason: `the ${params.prop}'s grip at contact lies ${far.toFixed(2)} m from the trailing shoulder, beyond the ${(REACH_LIMIT * arm).toFixed(2)} m the arm reaches`,
      fix: "stand the performer nearer the work point",
    }]);

  const period: number = stroke.period;
  const recover: number = REACH + cycles * period;
  const duration: number = recover + REACH;
  function ratio(t: number): number {
    return t / duration;
  }
  const events: IAutoMovieMotionEvent[] = [{ name: "ready", time: REACH }];
  for (let k: number = 1; k <= cycles; k++)
    for (const mark of stroke.marks)
      events.push({
        name: `${mark.name}${k}`,
        time: REACH + (k - 1 + mark.share) * period,
      });
  events.push({ name: "recover", time: recover });

  const phaseAt: (t: number) => number = prepareToolWorkPhase(
    REACH,
    recover,
    period,
    0,
  );
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    ...(["left", "right"] as const).map(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanContactWindow => ({
        part: `${side}Foot`,
        kind: "plant",
        start: 0,
        end: 1,
        support: { kind: "ground" },
      }),
    ),
    {
      part: `${lead}Hand`,
      kind: "grip",
      start: ratio(REACH),
      end: ratio(recover),
      support: { kind: "prop", subject: params.prop, carries: false },
    },
  ];
  const trailGrip: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    trail,
    "grip",
  )();
  const leadGrip: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    lead,
    "grip",
  )();
  const alignLead: (
    world: Pick<IAutoMovieMotionHumanHand.IFrame, HumanHandAxis>,
  ) => IAutoMovieQuaternion = prepareHumanHandAlignment(leadGrip);

  // The sunk root and the planted legs under it, the same all along.
  const deepest: number = BOW * down;
  const root: IAutoMovieVector3 = {
    ...entry.posture.root,
    y: entry.posture.root.y - SINK * body.measure.stature * down,
  };
  const stood: Pick<IAutoMovieMotionHumanPosture, "root" | "yaw"> = {
    ...entry.posture,
    root,
  };
  const leftLeg: IAutoMovieHumanLimbGoal = prepareHumanLegGoal(body, "left")(
    stood,
    entry.feet.left,
    true,
  );
  const rightLeg: IAutoMovieHumanLimbGoal = prepareHumanLegGoal(body, "right")(
    stood,
    entry.feet.right,
    true,
  );
  const elbow: ReturnType<typeof prepareElbow> = prepareElbow(
    trailShoulder,
    stroke.leadward,
  );
  const closed: ReturnType<typeof prepareClosed> = prepareClosed(
    leadGrip.point,
    alignLead,
    stroke.chest,
  );

  function posture(t: number): IAutoMovieMotionHumanPosture {
    const pose: ILongToolStrokePose = stroke.pose(phaseAt(t));
    // The trailing hand holds the tool laid on the stroke's line.
    const rotation: IAutoMovieQuaternion = align({
      normal: pose.line,
      forward: pose.facing,
    });
    const trailArm: IAutoMovieHumanLimbGoal = {
      point: AutoMovieEngineVector3.subtract(
        pose.grip,
        AutoMovieEngineQuaternion.rotateVector(rotation, trailGrip.point),
      ),
      rotation,
      contact: trailGrip.point,
      bend: elbow(pose.grip),
    };
    // The lead hand closes on the line at its slide, from the body's side.
    const leadArm: IAutoMovieHumanLimbGoal = closed(
      AutoMovieEngineVector3.add(
        pose.grip,
        AutoMovieEngineVector3.scale(pose.line, pose.slide),
      ),
      pose.line,
    );
    return {
      ...entry.posture,
      root: { ...root },
      pitch: entry.posture.pitch + deepest * pose.reach,
      limbs: {
        ...entry.posture.limbs,
        leftLeg,
        rightLeg,
        ...(trail === "left"
          ? { leftArm: trailArm, rightArm: leadArm }
          : { rightArm: trailArm, leftArm: leadArm }),
      },
    };
  }
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    events,
    contacts,
    posture,
  };
  return readHumanValidation(context, (): IAutoMovieMotionHumanActionPlan => trajectoryArmGoal({
    context,
    plan,
    side: trail,
    rest: prepareHumanArmAnglesAngles(trail)(entry.pose),
    grasp: ["hand"],
    with: [
      {
        side: lead,
        rest: prepareHumanArmAnglesAngles(lead)(entry.pose),
        grasp: ["hand"],
      },
    ],
    span: { start: 0, ready: REACH, relax: duration - REACH, end: duration },
  }));
}
