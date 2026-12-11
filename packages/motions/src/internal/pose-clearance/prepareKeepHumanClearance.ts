import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionChain,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BONES_ARMS } from "../body-kinematics/HUMAN_BONES_ARMS";
import { prepareHumanChainPlace } from "../body-kinematics/prepareHumanChainPlace";
import type { IHumanChainPrepared } from "../limb-chain-placement/IHumanChainPrepared";
import { humanChainBetween } from "../limb-chain-placement/humanChainBetween";
import { prepareHumanChain } from "../limb-chain-placement/prepareHumanChain";
import { prepareHumanChainWrite } from "../limb-chain-placement/prepareHumanChainWrite";
import type { IPrepareHumanAdaptiveKnotsKnots } from "../posture-curves/IPrepareHumanAdaptiveKnotsKnots";
import { prepareHumanAdaptiveKnotsResult } from "../posture-curves/prepareHumanAdaptiveKnots";
import { humanSampledKnotLimit } from "../posture-curves/sampling/humanSampledKnotLimit";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { ZERO_TUPLE } from "../reference-frames/ZERO_TUPLE";
import { prepareFirstHumanBinding } from "../reference-frames/prepareFirstHumanBinding";
import type { IMeasuredPart } from "./IMeasuredPart";
import type { IPrepareKeepHumanClearanceKeptChain as IKeptChain } from "./IPrepareKeepHumanClearanceKeptChain";
import type { IPrepareKeepHumanClearanceKeptMargin as IKeptMargin } from "./IPrepareKeepHumanClearanceKeptMargin";
import { PREPARE_KEEP_HUMAN_CLEARANCE_SOLVER as KEEP_SOLVER } from "./PREPARE_KEEP_HUMAN_CLEARANCE_SOLVER";
import { prepareKeepHumanClearanceKept as prepareKept } from "./prepareKeepHumanClearanceKept";
import { prepareMeasuredPart } from "./prepareMeasuredPart";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Restore the requested clearance at every sampled posture. */
export function prepareKeepHumanClearance<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanClearance.IKeep<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const arm: AutoMovieHumanoidBone | undefined = props.parts.find(
    (part: AutoMovieHumanoidBone): boolean => HUMAN_BONES_ARMS.includes(part),
  );
  if (arm !== undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "parts",
      value: arm,
      reason: `the ${arm} moves on the arm planner's trajectory, which a clearance modifier after it cannot reach`,
      fix: "keep the arm clear through `Reach.arm`'s `keep`",
    }]);
  const chains: IKeptChain[] = [];
  for (const part of props.parts) {
    const measured: IMeasuredPart = prepareMeasuredPart(context, part, props.subjects);
    if (measured.profile.length === 0)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "parts",
        value: part,
        reason: `the ${part} carries no collider on this body, so it has no distance to keep`,
        fix: "name a bone that carries a collider segment",
      }]);
    const side: AutoMovieHumanSide | undefined = part.startsWith("left")
      ? "left"
      : part.startsWith("right")
        ? "right"
        : undefined;
    const leg: AutoMovieHumanoidBone[] | null =
      side === undefined
        ? null
        : humanChainBetween(context.body, `${side}UpperLeg`, part);
    const bones: AutoMovieHumanoidBone[] | null =
      leg ?? humanChainBetween(context.body, "spine", part);
    if (bones === null)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "parts",
        value: part,
        reason: `the ${part} moves with the root, so no joint of its own keeps it clear`,
        fix: "place the root clear of the subject in the act, or keep a bone above the hips",
      }]);
    const prepared: IHumanChainPrepared = prepareHumanChain(
      context.body,
      bones,
    );
    chains.push({
      ...measured,
      prepared,
      place: prepareHumanChainPlace(context.body, prepared),
      reach: prepareFirstHumanBinding((): ReturnType<typeof AutoMovieEngineMotionChain.prepareReach> =>
        AutoMovieEngineMotionChain.prepareReach({
          chain: prepared.links,
          point: measured.profile[0]!.offset,
          solver: KEEP_SOLVER,
        }),
      ),
      write: prepareHumanChainWrite(context.body, prepared),
      held:
        leg === null
          ? (): boolean => false
          : side === "left"
            ? (posture: IAutoMovieMotionHumanPosture): boolean =>
                posture.limbs.leftLeg !== undefined
            : (posture: IAutoMovieMotionHumanPosture): boolean =>
                posture.limbs.rightLeg !== undefined,
    });
  }
  // The bones measured each second: the parts and the own bones they keep
  // clear of. The bones posed: those, and every chain with its parent.
  const measured: readonly AutoMovieHumanoidBone[] = [
    ...props.parts,
    ...props.subjects.flatMap(
      (
        subject: IAutoMovieMotionHumanClearance.ISubject,
      ): readonly AutoMovieHumanoidBone[] =>
        subject.type === "own" ? subject.bones : [],
    ),
  ];
  const requested: readonly AutoMovieHumanoidBone[] = [
    ...measured,
    ...chains.flatMap((chain: IKeptChain): AutoMovieHumanoidBone[] => [
      ...chain.prepared.requested,
    ]),
  ];
  const general: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.margin === undefined &&
    props.subjects.some(
      (subject: IAutoMovieMotionHumanClearance.ISubject): boolean =>
        subject.type !== "performer",
    )
      ? AutoMovieMotionHumanDefaults.number(context, {
          key: "clearance.margin",
        })
      : undefined;
  const partner: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.margin === undefined &&
    props.subjects.some(
      (subject: IAutoMovieMotionHumanClearance.ISubject): boolean =>
        subject.type === "performer",
    )
      ? AutoMovieMotionHumanDefaults.number(context, {
          key: "clearance.partner",
        })
      : undefined;
  // The nominal value sets the minimum. A draw can only ask for extra room.
  const ranged: IAutoMovieMotionHumanVariation.IRange | undefined =
    typeof props.margin === "number" ? undefined : props.margin;
  const drawn: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    ranged === undefined
      ? undefined
      : AutoMovieMotionHumanVariation.quantity(context, { range: ranged });
  const stated: IKeptMargin | undefined =
    props.margin === undefined
      ? undefined
      : typeof props.margin === "number"
        ? { preferred: props.margin, minimum: props.margin }
        : ((
            range: IAutoMovieMotionHumanVariation.IRange,
            value: number,
          ): IKeptMargin => {
            const { scatter: _scatter, ...still } = range;
            const minimum: number = AutoMovieMotionHumanVariation.quantity(
              context,
              { range: still },
            ).value;
            return { preferred: Math.max(minimum, value), minimum };
          })(props.margin, drawn!.value);
  const variations: IAutoMovieMotionHumanVariation.IUse[] =
    drawn === undefined ? [] : [{ ...drawn.use, value: stated!.preferred }];
  const margins: readonly IKeptMargin[] = props.subjects.map(
    (subject: IAutoMovieMotionHumanClearance.ISubject): IKeptMargin => {
      if (stated !== undefined) return stated;
      const value: number =
        subject.type === "performer" ? partner!.value : general!.value;
      return { preferred: value, minimum: value };
    },
  );
  const minimum: readonly number[] = margins.map(
    (target: IKeptMargin): number => target.minimum,
  );
  const preferred: readonly number[] | undefined = margins.some(
    (target: IKeptMargin): boolean => target.preferred > target.minimum,
  )
    ? margins.map((target: IKeptMargin): number => target.preferred)
    : undefined;
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const bones: AutoMovieHumanoidBone[] = chains
    .flatMap(
      (chain: IKeptChain): readonly AutoMovieHumanoidBone[] =>
        chain.prepared.bones,
    )
    .filter(
      (
        bone: AutoMovieHumanoidBone,
        i: number,
        all: readonly AutoMovieHumanoidBone[],
      ): boolean => all.indexOf(bone) === i,
    );
  // Fit clinical angles at the knots AutoKnots places.
  const kept: ReturnType<typeof prepareKept> = prepareKept(
    context,
    props.subjects,
    minimum,
    preferred,
    chains,
    requested,
  );
  const sampled: ReturnType<typeof prepareHumanAdaptiveKnotsResult> = prepareHumanAdaptiveKnotsResult({
    start,
    end,
    evaluate: (t: number): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> => {
      const held: ReturnType<typeof kept> = kept(entry, t);
      if (!held.success) return held;
      return {
        ...held,
        value: bones.flatMap(
          (bone: AutoMovieHumanoidBone): readonly number[] =>
            held.value.joints[bone] ?? ZERO_TUPLE,
        ),
      };
    },
    tolerance: {
      kind: "absolute",
      absolute: AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE,
    },
    maxKnots: humanSampledKnotLimit(end - start, HUMAN_ARM_TRAJECTORY_STEP),
  });
  if (!sampled.success) return sampled;
  const knots: IPrepareHumanAdaptiveKnotsKnots = sampled.value;
  const last: number = knots.times.length - 1;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: bones.flatMap(
      (
        bone: AutoMovieHumanoidBone,
        b: number,
      ): IAutoMovieMotionHumanPreparedJoint[] => {
        const offset: number = 3 * b;
        const original: readonly [number, number, number] =
          entry.joints[bone] ?? ZERO_TUPLE;
        if (
          knots.values.every(
            (values: readonly number[]): boolean =>
              values[offset] === original[0] &&
              values[offset + 1] === original[1] &&
              values[offset + 2] === original[2],
          )
        )
          return [];
        return [
          prepareHumanJointTrack({
            start,
            end,
            bone,
            blend: "replace",
            angles: knots.times.map(
              (
                time: number,
                k: number,
              ): AutoMovieEngineMotionKeyCurve.IVectorKey => {
                const values: readonly number[] = knots.values[k]!;
                return {
                  type: k === 0 || k === last ? "stop" : "pass",
                  time,
                  value: {
                    x: values[offset]!,
                    y: values[offset + 1]!,
                    z: values[offset + 2]!,
                  },
                };
              },
            ),
          }),
        ];
      },
    ),
    defaults: [general, partner].flatMap(
      (
        numbered: IAutoMovieMotionHumanDefault.INumbered | undefined,
      ): IAutoMovieMotionHumanDefault.IUse[] =>
        numbered === undefined ? [] : [numbered.use],
    ),
    variations,
  });
  return { ...sampled, value };
}
