import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanBalanceReadingPlaced } from "../balance-reading/IHumanBalanceReadingPlaced";
import { prepareHumanBalanceReadingPlacement } from "../balance-reading/prepareHumanBalanceReadingPlacement";
import { HUMAN_POSTURE_KNEE } from "../body-kinematics/HUMAN_POSTURE_KNEE";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareHumanPostureShort } from "../jump/prepareHumanPostureShort";
import { prepareHumanLegArc } from "../limb-chain-placement/prepareHumanLegArc";
import { walkLongestStep } from "../locomotion/walkLongestStep";
import type { IHumanLegKey } from "../prepared-tracks/IHumanLegKey";
import { prepareHumanLegTrack } from "../prepared-tracks/prepareHumanLegTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import type { ICaptureFoot } from "./ICaptureFoot";
import type { ICaptureStep } from "./ICaptureStep";
import type { ICaptureStood } from "./ICaptureStood";
import type { ICaptureSwing } from "./ICaptureSwing";

/**
 * Catches a push with capture steps: when the impulse carries the
 * extrapolated centre of mass outside the support, the feet step to where it
 * can be caught; when the base absorbs it, nothing moves.
 */
export function stepCapture<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.ICapture<Instant>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const step: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "step.length" });
  const clearance: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "step.clearance" });
  const period: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "step.period" });
  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "balance.margin" });
  const defaults: IAutoMovieMotionHumanDefault.IUse[] = [
    step.use,
    clearance.use,
    period.use,
    margin.use,
  ];
  const feet: IAutoMovieMotionHumanActionContext["entry"]["feet"] =
    context.entry.feet;
  if (!feet.left.planted || !feet.right.planted)
    return refuseHumanMotion({
      kind: "base",
      axis: "impulse",
      value: "unplanted",
      reason: "capture steps start from a stance on both feet",
      fix: "enter the act standing on both feet",
    }, context.offset, context.entry.posture.root);
  const total: number = props.phases.end;
  const opening = readHumanValidation(context, () => props.phases.time(props.time));
  if (!opening.success) return opening;
  const start: number = opening.value;
  const body: IAutoMovieMotionHumanBody = context.body;
  const placed: IHumanBalanceReadingPlaced =
    prepareHumanBalanceReadingPlacement(body)(context.entry.posture);
  const floor: number =
    placed.base.reduce(
      (sum: number, point: IAutoMovieVector3): number => sum + point.y,
      0,
    ) / placed.base.length;
  const hip: number =
    (body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!.y +
      body.rest[AutoMovieEngineBoneIndex.rightUpperLeg]!.y) /
    2;
  const decision =
    AutoMovieEngineKinematics.prepareResolveAutoMovieBalanceOutcome({
      mass: body.massModel.mass,
      length: placed.centre.y - floor,
      reach: Math.min(step.value, walkLongestStep() * hip),
      margin: margin.value,
      step: period.value,
    })({
      centre: placed.centre,
      velocity: ZERO,
      impulse: props.impulse,
      support: placed.base,
    });
  const locate = (source: IAutoMovieConstraintError): IAutoMovieMotionError =>
    toHumanMotionError({
      kind: "base",
      axis: source.axis ?? "impulse",
      value: source.value,
      feasible: source.feasible ?? null,
      reason: source.reason,
      fix: source.fix,
      source,
    }, context.offset + start, source.location?.point ?? placed.centre, source.severity);
  const warnings = decision.warnings === undefined
    ? {}
    : { warnings: decision.warnings.map(locate) };
  if (!decision.success)
    return { success: false, value: null, errors: decision.errors.map(locate), ...warnings };
  const outcome = decision.value;
  if (outcome.outcome === "fall")
    return { ...refuseHumanMotion({
      kind: "base",
      axis: "impulse",
      value: Math.hypot(props.impulse.x, props.impulse.z),
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: outcome.bounds.step,
        unit: "newton-seconds",
      },
      reason: `the push carries the extrapolated centre beyond what capture steps reach`,
      fix: "use a fall, or a smaller impulse",
    }, context.offset + start, placed.centre), ...warnings };
  if (outcome.outcome === "absorb" || outcome.steps.length === 0)
    return { success: true, value: prepareHumanPart({ defaults }), ...warnings };
  const limit = outcome.steps.findIndex((_, i) => start + (i + 1) * period.value > total + 1e-9);
  const timeRefusal = limit === -1 ? undefined : toHumanMotionError({
      kind: "parameter",
      axis: "time",
      value: props.time,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: total - outcome.steps.length * period.value,
        unit: "seconds",
      },
      reason: `${outcome.steps.length} capture steps take ${(outcome.steps.length * period.value).toFixed(3)} s after the push, past the act's end`,
      fix: "push earlier or lengthen the act",
    }, context.offset + start, placed.centre);
  if (limit === 0)
    return { success: false, value: null, errors: [timeRefusal!], ...warnings };
  // Each step swings the foot nearer its landing first, then the other,
  // alternating, one per period from the push; a swing's foot keeps its
  // rotation and lands with its sole on the floor at the landing.
  // With each swing go the places both feet stand at once it has landed.
  const entered: ICaptureStood = {
    time: start,
    left: { ankle: feet.left.ankle, rotation: feet.left.rotation },
    right: { ankle: feet.right.ankle, rotation: feet.right.rotation },
  };
  const soles: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(body, "left", "sole")(),
    right: prepareHumanFootOffset(body, "right", "sole")(),
  };
  const planned: readonly ICaptureStep[] = (limit === -1 ? outcome.steps : outcome.steps.slice(0, limit)).reduce(
    (
      earlier: readonly ICaptureStep[],
      landing: IAutoMovieVector3,
      index: number,
    ): readonly ICaptureStep[] => {
      const before: ICaptureStep | undefined = earlier.at(-1);
      const stood: ICaptureStood = before?.stood ?? entered;
      const left: boolean =
        before === undefined
          ? AutoMovieEngineVector3.horizontalDistance(
              feet.left.ankle,
              landing,
            ) <=
            AutoMovieEngineVector3.horizontalDistance(
              feet.right.ankle,
              landing,
            )
          : before.swing.side === "right";
      const side: AutoMovieHumanSide = left ? "left" : "right";
      const departure: IAutoMovieMotionHumanFoot.IPlacement = left
        ? stood.left
        : stood.right;
      const arrival: IAutoMovieMotionHumanFoot.IPlacement = {
        ankle: AutoMovieEngineVector3.subtract(
          { x: landing.x, y: floor, z: landing.z },
          AutoMovieEngineQuaternion.rotateVector(
            departure.rotation,
            soles[side],
          ),
        ),
        rotation: departure.rotation,
      };
      const time: number = start + (index + 1) * period.value;
      return [
        ...earlier,
        {
          swing: {
            side,
            start: start + index * period.value,
            end: time,
            departure,
            arrival,
          },
          stood: left
            ? { time, left: arrival, right: stood.right }
            : { time, left: stood.left, right: arrival },
        },
      ];
    },
    [],
  );
  const origin = AutoMovieEngineVector3.prepareLerp(feet.left.ankle, feet.right.ankle)(0.5);
  const root = context.entry.posture.root;
  const heading = humanPostureHeading(context.entry.posture);
  const hips = prepareHipJoints(body)(root, heading, context.entry.posture.joints.hips);
  const short = prepareHumanPostureShort(body)(HUMAN_POSTURE_KNEE);
  const position: AutoMovieEngineMotionKeyCurve.IVectorKey[] = [{ type: "stop", time: start, value: root }];
  const errors: IAutoMovieMotionError[] = [];
  for (const { stood } of planned) {
    const middle = AutoMovieEngineVector3.prepareLerp(stood.left.ankle, stood.right.ankle)(0.5);
    const moved = { x: middle.x - origin.x, y: 0, z: middle.z - origin.z };
    const leftDrop = short(AutoMovieEngineVector3.add(hips.left, moved), stood.left.ankle);
    const rightDrop = short(AutoMovieEngineVector3.add(hips.right, moved), stood.right.ankle);
    if (leftDrop === -Infinity || rightDrop === -Infinity) {
      errors.push(toHumanMotionError({
        kind: "reach", axis: "impulse", value: props.impulse,
        reason: `the landing at ${stood.time} s puts a planted ankle beyond its hip's horizontal reach`,
        fix: "use a fall, or a smaller push",
      }, context.offset + stood.time, leftDrop === -Infinity ? stood.left.ankle : stood.right.ankle));
      break;
    }
    position.push({ type: "stop", time: stood.time, value: {
      x: root.x + moved.x,
      y: root.y - Math.max(0, leftDrop, rightDrop),
      z: root.z + moved.z,
    } });
  }
  if (errors.length === 0 && timeRefusal !== undefined) errors.push(timeRefusal);
  if (position.length === 1) return { success: false, value: null, errors, ...warnings };
  const steps = planned.slice(0, position.length - 1);
  const end = errors.length === 0 ? total : steps.at(-1)!.stood.time;
  const swings: readonly ICaptureSwing[] = steps.map(
    (step: ICaptureStep): ICaptureSwing => step.swing,
  );
  const moves: readonly ICaptureFoot[] = [
    {
      side: "left",
      part: "leftFoot",
      swings: swings.filter(
        (swing: ICaptureSwing): boolean => swing.side === "left",
      ),
    },
    {
      side: "right",
      part: "rightFoot",
      swings: swings.filter(
        (swing: ICaptureSwing): boolean => swing.side === "right",
      ),
    },
  ];
  const part = readHumanValidation(context, () => prepareHumanPart({
    tracks: [
      prepareHumanRootTrack({
        start,
        end,
        position,
        rotation: [{ type: "stop", time: start, value: heading }],
      }),
      ...moves.map(
        ({ side, swings: own }: ICaptureFoot): IAutoMovieMotionHumanPreparedLimb => {
          const first: ICaptureSwing | undefined = own[0];
          const keys: IHumanLegKey[] = own.flatMap(
            (swing: ICaptureSwing): IHumanLegKey[] => {
              const apex: IAutoMovieMotionHumanFoot.IPlacement =
                prepareHumanLegArc(
                  swing.departure,
                  swing.arrival,
                  clearance.value,
                )(0.5);
              return [
                {
                  type: "stop",
                  time: swing.start,
                  ankle: swing.departure.ankle,
                  rotation: swing.departure.rotation,
                },
                {
                  type: "pass",
                  time: (swing.start + swing.end) / 2,
                  ankle: apex.ankle,
                  rotation: apex.rotation,
                },
                {
                  type: "stop",
                  time: swing.end,
                  ankle: swing.arrival.ankle,
                  rotation: swing.arrival.rotation,
                },
              ];
            },
          );
          const last: ICaptureSwing | undefined = own.at(-1);
          return prepareHumanLegTrack(context, {
            side,
            start,
            end,
            ...(first === undefined ? {} : { settled: first.end }),
            keys: [
              ...(first?.start === start
                ? []
                : [{
                    type: "stop" as const,
                    time: start,
                    ankle: entered[side].ankle,
                    rotation: entered[side].rotation,
                  }]),
              ...keys,
              ...(last !== undefined && last.end < end
                ? [
                    {
                      type: "stop" as const,
                      time: end,
                      ankle: last.arrival.ankle,
                      rotation: last.arrival.rotation,
                    },
                  ]
                : []),
            ],
          });
        },
      ),
    ],
    contacts: moves.flatMap(
      ({
        part,
        swings: own,
      }: ICaptureFoot): IAutoMovieMotionHumanPreparedContact[] =>
        // A foot stands from the act's start or its last landing until it
        // next lifts, or the act ends.
        [...own, undefined]
          .map(
            (
              next: ICaptureSwing | undefined,
              i: number,
            ): IAutoMovieMotionHumanPreparedContact => ({
              part,
              kind: "plant",
              support: { kind: "ground" },
              start: (i === 0 ? 0 : own[i - 1]!.end) / total,
              end: (next?.start ?? end) / total,
            }),
          )
          .filter(
            (window: IAutoMovieMotionHumanPreparedContact): boolean =>
              window.end > window.start,
          ),
    ),
    events: swings.map(
      (swing: ICaptureSwing, index: number): IAutoMovieMotionEvent => ({
        name: `capture${index + 1}`,
        time: swing.end,
      }),
    ),
    defaults,
  }));
  if (!part.success) return { ...part, errors: [...part.errors, ...errors], ...warnings };
  return errors.length === 0
    ? { ...part, ...warnings }
    : { success: false, value: part.value, errors, ...warnings };
}
