import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieFitDigitToTarget,
  IAutoMovieHumanDigitGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareFrameRead } from "../../hand-placement/human-hand/prepareFrameRead";
import { certifyHumanHandSequence } from "../../pose-clearance/certifyHumanHandSequence";
import type { Goals } from "./Goals";
import type { IDigitMiss } from "./IDigitMiss";
import type { IInstrumentDigit } from "./IInstrumentDigit";
import type { IInstrumentDigitFits } from "./IInstrumentDigitFits";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Read the actual fitted tip or pad against its requested contact point. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  digits: readonly IInstrumentDigit[],
): IInstrumentDigitFits {
  const point = AutoMovieMotionHumanDefaults.number(context, {
    key: "contact.point",
  });
  const touch = AutoMovieMotionHumanDefaults.number(context, {
    key: "contact.touch",
  });
  const sensors = digits.map(({ digit, surface }: IInstrumentDigit) => {
    const prepared = prepareFrameRead(context.body, side, surface, "relaxed");
    return {
      digit,
      surface,
      kind: surface.endsWith("Tip") ? "tip" : "pad",
      ...prepared,
    };
  });
  const chains: AutoMovieHumanoidBone[][] = digits.map(
    ({ digit }: IInstrumentDigit): AutoMovieHumanoidBone[] =>
      AutoMovieEngineKinematics.humanoidDigitBones(digit),
  );
  const unique = chains.filter(
    (chain: AutoMovieHumanoidBone[], index: number): boolean =>
      chains.findIndex((earlier: AutoMovieHumanoidBone[]): boolean => earlier[0] === chain[0]) === index,
  );
  const bones = preparePoseBones(context.body, [...new Set(
    sensors.flatMap((sensor): readonly AutoMovieHumanoidBone[] => sensor.requiredBones()),
  )]);
  function misses(pose: IAutoMoviePose, goals: Goals): readonly IDigitMiss[] {
    const placed: IAutoMovieResolvedBones = bones(pose);
    return sensors.flatMap(({ digit, kind, read }): IDigitMiss[] => {
      const goal: IAutoMovieHumanDigitGoal | undefined = goals[digit];
      if (goal === undefined || goal.surface !== kind) return [];
      const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        goal.point,
        read(placed).point,
      );
      const distance: number = AutoMovieEngineVector3.length(delta);
      return distance > point.value ? [{ digit, delta, distance }] : [];
    });
  }
  return {
    defaults: [point.use, ...(unique.length > 1 ? [touch.use] : [])],
    offsets(pose: IAutoMoviePose): ReadonlyMap<IAutoMovieMotionHumanHand.DigitSurface, IAutoMovieVector3> {
      const placed: IAutoMovieResolvedBones = bones(pose);
      const hand = AutoMovieEngineRigidTransform.bone(placed[AutoMovieEngineBoneIndex[`${side}Hand`]]!);
      const local = AutoMovieEngineRigidTransform.prepareLocalPoint(hand);
      return new Map(sensors.map(({ surface, read }): [IAutoMovieMotionHumanHand.DigitSurface, IAutoMovieVector3] =>
        [surface, local(read(placed).point)],
      ));
    },
    misses,
    preparePointFit(): ReturnType<IInstrumentDigitFits["preparePointFit"]> {
      const { body } = context;
      const suffix: string = side === "left" ? "Left" : "Right";
      const fitters = sensors.map(({ digit, surface, kind }, index: number) => ({
        digit,
        kind,
        fit: AutoMovieEngineKinematics.prepareFitDigitToTarget({
          skeleton: body.skeleton,
          topology: body.topology,
          rig: body.poseResolution,
          bones: chains[index]!,
          effector: body.surfaces.regions[`${surface}${suffix}` as AutoMovieHumanoidRegion],
          jointAxes: AutoMovieEngineHumanoidJointAxes,
          restFrames: AutoMovieEngineHumanoidRestFrame,
        }),
      }));
      // Keep the anatomical surface and projected joint ranges. At a playing
      // point the digit can roll or uncouple if facing and curl would miss it.
      return (pose: IAutoMoviePose, goals: Goals, missed: readonly IDigitMiss[]): IAutoMoviePose => {
        const edits = new Map<AutoMovieHumanoidBone, IAutoMovieJointPose>();
        for (const { digit } of missed) {
          const goal: IAutoMovieHumanDigitGoal = goals[digit]!;
          const { fit } = fitters.find((item) => item.digit === digit && item.kind === goal.surface)!;
          context.work?.({
            kind: "fit", operation: "fitDigitToTarget", command: "AutoMovieMotionHumanHand.voice",
          });
          const fitted: IAutoMovieFitDigitToTarget.IResult = fit(pose, goal.point);
          for (const joint of fitted.joints) edits.set(joint.bone, joint);
        }
        return { ...pose, joints: pose.joints.map((joint) => edits.get(joint.bone) ?? joint) };
      };
    },
    verify(
      pose: IAutoMoviePose,
      at: number,
      goals: Goals,
      axis: (digit: AutoMovieHumanDigit) => string,
      measured: readonly IDigitMiss[] = misses(pose, goals),
    ): ReturnType<IInstrumentDigitFits["verify"]> {
      if (measured.length === 0) return { success: true, value: undefined };
      return humanValidationFailure(context, measured.map((miss: IDigitMiss): IHumanMotionAbortProps => ({
        kind: "reach",
        axis: axis(miss.digit),
        value: miss.distance,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: point.value,
          unit: "m",
        },
        reason: `${miss.digit} misses the playing surface by ${miss.distance} m at ${at} s`,
        fix: "move the wrist or trade the note to a reachable digit",
      })), at);
    },
    certify(
      tracks: readonly IAutoMovieMotionHumanPreparedJoint[],
      poses: readonly IAutoMoviePose[],
      start: number,
      end: number,
    ): ReturnType<typeof certifyHumanHandSequence> {
      return unique.length > 1
        ? certifyHumanHandSequence(context, unique, tracks, poses, start, end, touch.value)
        : { success: true, value: undefined };
    },
  };
}
