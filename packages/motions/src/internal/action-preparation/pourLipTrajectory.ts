import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPour,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanArmTargetGoal } from "../arm-targeting/prepareHumanArmTargetGoal";
import { humanArmCarryCarried } from "../arm-trajectory/humanArmCarryCarried";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { UP } from "../reference-frames/UP";
import { placeHumanActionResult } from "./placeHumanActionResult";
import { prepareHumanPlan } from "./prepareHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the held lip's offset and the recipient's stage placements. During
 * tipping and righting the wrist moves around the lip placed above the mouth:
 * the lip's turn picks the wrist's turn, and that turn locates the wrist.
 * The carried planner fits and admits the arm as one trajectory.
 */
export function pourLipTrajectory(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPour.IParams>,
  { phases, base, side, lip, outward, receiving }: ILipTrajectory,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { source, target, gap, tilt } = context.params;
  const ready: number = phases.time("tipStart");
  const flowStart: number = phases.time("flowStart");
  const flowEnd: number = phases.time("flowEnd");
  const relax: number = phases.time("retreatStart");
  const span: IAutoMovieMotionHumanArmPlanned.ISpan = {
    start: 0,
    ready,
    relax,
    end: phases.end,
    knots: [flowStart, flowEnd],
  };
  const resting: boolean =
    receiving.reader.restsThrough?.(context.offset + phases.end) === true;
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const mouth: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> | undefined = resting
    ? undefined
    : AutoMovieMotionHumanFrame.prepareAt(context, {
        target: { type: "site", entity: target, site: "mouth" },
      });
  const positions: IAutoMovieVector3[] = [];
  for (const time of resting ? [ready] : [ready, flowStart, relax]) {
    const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> | undefined =
      mouth?.(time);
    warnings.push(...(frame?.warnings ?? []));
    if (frame !== undefined && !frame.success) {
      errors.push(...frame.errors);
      continue;
    }
    const position: IAutoMovieVector3 = (frame?.value ?? receiving.opening).position;
    positions.push({ ...position, y: position.y + gap });
  }
  const wrist: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "link", link: `${side}Hand` } },
  )(0);
  warnings.push(...(wrist.warnings ?? []));
  if (!wrist.success) errors.push(...wrist.errors);
  if (!wrist.success || errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length ? { warnings } : {}) };
  const approach: IAutoMovieVector3 = positions[0]!;
  const flow: IAutoMovieVector3 = resting ? approach : positions[1]!;
  const retreat: IAutoMovieVector3 = resting ? approach : positions[2]!;
  const hand: IAutoMovieRigidTransform = wrist.value;
  const inverseHand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    hand.rotation,
  );
  const lipInHand: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    inverseHand,
    AutoMovieEngineVector3.subtract(lip.position, hand.position),
  );
  const handInLip: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    AutoMovieEngineQuaternion.multiply(inverseHand, lip.rotation),
  );
  const baselineUp: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    lip.rotation,
    UP,
  );
  const levelAxis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
    baselineUp,
    UP,
  );
  const level: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    levelAxis,
  )(
    (Math.atan2(
      AutoMovieEngineVector3.length(levelAxis),
      AutoMovieEngineVector3.dot(baselineUp, UP),
    ) *
      180) /
      Math.PI,
  );
  const upright: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    level,
    lip.rotation,
  );
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(UP, outward);
  const turn: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const freedom: IAutoMovieHumanLimbGoal["freedom"] = {
    type: "cone",
    axis: AutoMovieEngineQuaternion.rotateVector(inverseHand, baselineUp),
    from: 0,
    to: TIP_CONE,
  };

  // The eased ratio of a time between two instants, 0 before and 1 after.
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const prepareRatio = (
    start: number,
    end: number,
  ): ((t: number) => number) => {
    return (t: number): number =>
      share(Math.max(0, Math.min(1, (t - start) / (end - start))));
  };
  const tipIn: ReturnType<typeof prepareRatio> = prepareRatio(ready, flowStart);
  const tipOut: ReturnType<typeof prepareRatio> = prepareRatio(flowEnd, relax);
  const weightIn: ReturnType<typeof prepareRatio> = prepareRatio(
    span.start,
    ready,
  );
  const weightOut: ReturnType<typeof prepareRatio> = prepareRatio(
    relax,
    span.end,
  );
  const toward: (ratio: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(approach, flow);
  const back: (ratio: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(retreat, flow);
  const hang: ReturnType<typeof AutoMovieMotionHumanBend.prepareHang> =
    AutoMovieMotionHumanBend.prepareHang(context.body, side);
  const armGoal: ReturnType<typeof prepareHumanArmTargetGoal> =
    prepareHumanArmTargetGoal(context.body, side);
  const goal = (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieHumanLimbGoal => {
    const tipping: number = t < flowEnd ? tipIn(t) : 1 - tipOut(t);
    const point: IAutoMovieVector3 =
      t < flowEnd ? toward(tipping) : back(tipping);
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.multiply(turn(tilt * tipping), upright),
      handInLip,
    );
    return {
      ...armGoal({
        surface: "wrist",
        shape: "relaxed",
        point,
        rotation,
        offset: lipInHand,
        bend: hang(posture),
      }),
      elbow: "strain",
      freedom,
    };
  };

  for (const [index, t, position] of [
    [0, ready, approach],
    [1, flowStart, flow],
    [2, relax, retreat],
  ] as const) {
    const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: `${side}Arm`,
      side,
      target: { type: "world", transform: { position, rotation: upright } },
      effector: { type: "held", prop: source, site: "lip" },
    })(t);
    warnings.push(...(measured.warnings ?? []));
    if (!measured.success) {
      errors.push(...measured.errors);
      continue;
    }
    const reach: typeof measured.value = measured.value;
    if (reach.slack < 0)
      errors.push(...refuseHumanMotion({
        kind: "reach",
        axis: `stages[${index}].goal.target`,
        value: reach.distance,
        feasible: {
          kind: "range",
          minimum: null,
          maximum: reach.reach,
          unit: "m",
        },
        reason: "the held lip cannot reach the mouth at that stage",
        fix: "move the recipient nearer or enter with a grip that reaches it",
      }, context.offset + t).errors);
  }
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length ? { warnings } : {}) };
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base,
    clock: phases.clock,
    primitives: [
      humanArmCarryCarried({
        body: context.body,
        side,
        start: span.start,
        end: span.end,
        rest: prepareHumanArmAnglesAngles(side)(context.entry.pose),
        span,
        goal,
        weight: (t) => (t < ready ? weightIn(t) : 1 - weightOut(t)),
      }),
    ],
  });
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(composed, context);
  if (placed.value === null) return withContactWarnings(noHumanMotionValue(placed), { warnings });
  const plan: typeof placed.value = placed.value;
  const value: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(
    {
      ...plan,
      events: [],
      contacts: plan.contacts.slice(base.contacts.length),
      ...(placed.success ? { hands: [side] } : {}),
    },
    {
      name: `pour.${side}Arm`,
      channels: [`${side}Arm`, `${side}Hand`],
      start: span.start,
      end: span.end,
    },
  );
  return withContactWarnings({ ...placed, value }, { warnings });
}

/** The source's allowed deviation from its asked up direction, degrees. */
const TIP_CONE: number = 10;

interface ILipTrajectory {
  phases: IAutoMovieMotionHumanPhases<string>;
  base: IAutoMovieMotionHumanActionPlan;
  side: AutoMovieHumanSide;
  lip: IAutoMovieRigidTransform;
  outward: IAutoMovieVector3;
  receiving: {
    reader: IAutoMovieMotionHumanPropReader;
    opening: IAutoMovieRigidTransform;
  };
}
