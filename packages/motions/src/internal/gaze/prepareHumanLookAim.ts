import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineMotionChain,
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionChain,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanChainPlace } from "../body-kinematics/prepareHumanChainPlace";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanChainPlaced } from "../limb-chain-placement/IHumanChainPlaced";
import type { IHumanChainPrepared } from "../limb-chain-placement/IHumanChainPrepared";
import { humanChainBetween } from "../limb-chain-placement/humanChainBetween";
import { prepareHumanChain } from "../limb-chain-placement/prepareHumanChain";
import { prepareHumanChainWrite } from "../limb-chain-placement/prepareHumanChainWrite";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import type { IHumanTrackKeys } from "../prepared-tracks/IHumanTrackKeys";
import { prepareHumanAimTrack } from "../prepared-tracks/prepareHumanAimTrack";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { LEFT } from "../reference-frames/LEFT";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { UP } from "../reference-frames/UP";
import { HUMAN_GAZE_ZERO_ANGLES as ZERO } from "./HUMAN_GAZE_ZERO_ANGLES";
import type { IHumanGazeFittedTrack as IFitted } from "./IHumanGazeFittedTrack";
import { VERTICAL } from "./VERTICAL";
import { holdingSide } from "./holdingSide";
import { prepareHeldSite } from "./prepareHeldSite";

/** Prepare the attachment-aware aim from its entry frame. */
export function prepareHumanLookAim<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanLook.IAim<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timed: IAutoMovieResult<IAutoMovieMotionInfluence, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMovieMotionInfluence => props.phases.influence(props));
  if (!timed.success) return timed;
  const influence: IAutoMovieMotionInfluence = timed.value;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  let carrier: AutoMovieHumanoidBone;
  if (props.effector.type === "bone") carrier = props.effector.bone;
  else {
    const hand: ReturnType<typeof holdingSide> = holdingSide(context, props.effector.prop);
    if (!hand.success) return hand;
    carrier = hand.value === "left" ? "leftHand" : "rightHand";
  }
  const bones: AutoMovieHumanoidBone[] | null = humanChainBetween(
    body,
    props.root,
    carrier,
  );
  if (bones === null)
    return refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "root",
      value: props.root,
      reason: `${carrier} does not descend from ${props.root}, so no chain from it turns the axis`,
      fix: `name ${carrier} or one of its ancestors as the root`,
    }, context.offset + influence.start);
  const chain: IHumanChainPrepared = prepareHumanChain(body, bones);
  const tolerance: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "contact.turn" });
  const live: boolean = (props.track ?? "live") === "live";
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  // A held prop's site, in the carrying hand's frame: read once, at the
  // window's opening, on the posture the act was entered in.
  const attached: ReturnType<typeof prepareHeldSite> | undefined =
    props.effector.type === "held"
      ? prepareHeldSite(context, chain, props.effector, entry, influence.start)
      : undefined;
  if (attached?.success === false) return withContactWarnings(noHumanMotionValue(attached), timed);
  const offset: IAutoMovieRigidTransform | undefined = attached?.value;
  const full: number = influence.start + influence.rise;
  const back: number = influence.end - influence.fall;
  const times: number[] = back > full ? [full, back] : [full];
  const placed: IHumanChainPlaced = prepareHumanChainPlace(body, chain)(entry);
  const write: ReturnType<typeof prepareHumanChainWrite> =
    prepareHumanChainWrite(body, chain);
  const tip: IAutoMovieRigidTransform = placed.frames.at(-1)!;
  const local: IAutoMovieRigidTransform = offset ?? ORIGIN;
  const world: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(tip.rotation, local.rotation),
    props.axis,
  );
  // A vertical axis turns about the body's left instead of the up.
  const up: IAutoMovieVector3 =
    Math.abs(world.y) > VERTICAL
      ? AutoMovieEngineQuaternion.rotateVector(humanPostureHeading(entry), LEFT)
      : UP;
  type IFrameAt = (t: number) => IAutoMovieRigidTransform;
  const target: IAutoMovieResult<IFrameAt, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IFrameAt => AutoMovieMotionHumanFrame.prepareAt(context, {
      target: props.target, delay: props.delay,
    }), influence.start);
  if (!target.success) return withContactWarnings(target, timed, attached);
  const sampleTarget: IFrameAt = target.value;
  function readTarget(time: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    return readHumanValidation(context, (): IAutoMovieRigidTransform => sampleTarget(time), time);
  }
  const frozen: ReturnType<typeof readTarget> | undefined = live ? undefined : readTarget(influence.start);
  if (frozen?.success === false) return withContactWarnings(frozen, timed, attached, target);
  // The chain solved once per key on the entry posture, refused where the
  // axis cannot come within the tolerance of the target.
  const turning: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
    AutoMovieEngineMotionChain.prepareAim({
      chain: chain.links,
      axis: props.axis,
      ...(offset === undefined ? {} : { offset }),
      solver: {
        iterations: AutoMovieEngineMotionChain.AIM_ITERATIONS,
        tolerance: AutoMovieEngineMotionChain.AIM_TOLERANCE,
      },
    });
  const warnings: IAutoMovieMotionError[] = [
    ...(timed.warnings ?? []), ...(attached?.warnings ?? []),
    ...(target.warnings ?? []), ...(frozen?.warnings ?? []),
  ];
  const fitted: IFitted[] = [];
  for (const time of times) {
      const goal: ReturnType<typeof readTarget> = frozen ?? readTarget(time);
      if (!goal.success) return withContactWarnings(goal, { warnings });
      if (frozen === undefined) warnings.push(...(goal.warnings ?? []));
      const result: IAutoMovieMotionChain.IAimResult = turning({
        base: placed.base,
        parent: placed.parent,
        target: goal.value.position,
        up,
      });
      if (result.residual > tolerance.value)
        return withContactWarnings(refuseHumanMotion({
          kind: "reach",
          performer: context.subject,
          axis: "target",
          value: result.residual,
          reason: `at ${time.toFixed(3)} s the chain from ${props.root} turns the axis no nearer than ${result.residual.toFixed(1)} degrees of the target`,
          fix: "start the chain from a joint nearer the trunk, or turn the body toward the target first",
        }, context.offset + time, goal.value.position), { warnings });
      fitted.push({
        time,
        posture: write(entry, placed, result.rotations),
      });
  }
  const window: IHumanTrackKeys = humanInfluenceKeys(influence);
  // The live input is this aim's own: its chain, which no other aim of the act
  // turns over the same window, and the second the window opens.
  const input: string = `look.aim.${props.root}.${carrier}.${influence.start}`;
  // A live target is followed at every sample: each bone takes an even share
  // of the turn that remains to it, the last one all of it.
  if (live)
    return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: prepareHumanPart({
      tracks: [
        prepareHumanAimTrack({
          ...window,
          input,
          bones,
          weights: bones.map(
            (_bone: AutoMovieHumanoidBone, i: number): number =>
              1 / (bones.length - i),
          ),
          axis: AutoMovieEngineQuaternion.rotateVector(
            offset?.rotation ?? ORIGIN.rotation,
            props.axis,
          ),
          ...(offset === undefined ? {} : { point: offset.position }),
        }),
      ],
      inputs: [
        {
          name: input,
          target: props.target,
          ...(props.delay === undefined ? {} : { delay: props.delay }),
        },
      ],
      defaults: [tolerance.use],
    }) };
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: prepareHumanPart({
    tracks: bones.map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint =>
        prepareHumanJointTrack({
          ...window,
          bone,
          blend: "replace",
          angles: fitted.map(
            (key: IFitted): AutoMovieEngineMotionKeyCurve.IVectorKey => {
              const angles: readonly [number, number, number] =
                key.posture.joints[bone] ?? ZERO;
              return {
                type: "stop",
                time: key.time,
                value: { x: angles[0], y: angles[1], z: angles[2] },
              };
            },
          ),
        }),
    ),
    defaults: [tolerance.use],
  }) };
}
