import {
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanSupportFrame,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGroundFrame } from "../../floor-contact-audit/prepareHumanGroundFrame";
import type { IAtContext as IHumanSupportFrameAtContext } from "./IAtContext";
import { entered as humanSupportFrameEntered } from "./entered";
import { prepareMovingFrame } from "./prepareMovingFrame";

type SupportFrame = IAutoMovieMotionHumanSupportFrame.IFrame;
type Reading = IAutoMovieResult<SupportFrame, IAutoMovieMotionError, SupportFrame | null>;

/*
 * The one reader of the frame a body's base rests on: the ground, a prop it
 * sits or stands on (a saddle, a cart's bed, a deck), or a performer's region
 * it is borne on, with that frame's velocity and acceleration at a second.
 * Every consumer reads it here: a presented weapon aimed in the support's
 * frame, a launch inheriting the support's velocity, the rider's inertial load,
 * a borne person.
 *
 * The support is the bearing contact the action is entered on
 * (`IHumanEntryState.supports`): the seat or the feet, not a gripping hand, the
 * first one on a prop or a person, the ground when every one is on the ground.
 * The velocity and the acceleration are the central differences of the
 * support's origin at the engine's plan-time step
 * (`AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep()`). A performer's region is read only at and
 * before the second evaluated (contract), so its differences are backward ones
 * over the same step.
 */

/**
 * The support's frame, velocity and acceleration at a film second.
 * Parameter context: The action's context.
 * Parameter named: A support named outright, such as the prop a walk is to step
 * onto; the one the action is entered on when absent.
 * Parameter measured: An already bound moving support's frame reader.
 * Returns: A reader of the frame at a film second.
 */
export function prepareAt(
  context: IHumanSupportFrameAtContext,
  named?: IAutoMovieMotionHumanContactWindow.ISupport,
  measured?: ReturnType<typeof prepareMovingFrame>,
): (t: number) => Reading {
  const support: IAutoMovieMotionHumanContactWindow.ISupport =
    named ?? humanSupportFrameEntered(context);
  if (support.kind === "ground") {
    const frame: IAutoMovieRigidTransform = prepareHumanGroundFrame(support);
    return (): Reading => ({ success: true, value: {
      support,
      position: { ...frame.position },
      rotation: { ...frame.rotation },
      velocity: { x: 0, y: 0, z: 0 },
      acceleration: { x: 0, y: 0, z: 0 },
    } });
  }
  const h: number =
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep();
  const twice: number = 2 * h;
  const frameAt: ReturnType<typeof prepareMovingFrame> =
    measured ?? prepareMovingFrame(context, support);
  const person: boolean = support.kind === "person";
  // The difference quotients, one over the step, over twice it and over its
  // square.
  const rate: number = 1 / h;
  const centred: number = 1 / twice;
  const squared: number = 1 / (h * h);
  return (t: number): Reading => {
    const current: ReturnType<typeof frameAt> = frameAt(t);
    if (!current.success && current.value === null) return { ...current, value: null };
    // A person is read only up to the second evaluated: backward differences.
    const first: ReturnType<typeof frameAt> = frameAt(t - (person ? twice : h));
    const last: ReturnType<typeof frameAt> = frameAt(person ? t - h : t + h);
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const sample of [current, first, last]) {
      warnings.push(...(sample.warnings ?? []));
      if (!sample.success) errors.push(...sample.errors);
    }
    const notes: Pick<Reading, "warnings"> = warnings.length === 0 ? {} : { warnings };
    if (first.value === null || last.value === null)
      return { success: false, value: null, errors, ...notes };
    const frame: IAutoMovieRigidTransform = current.value!;
    const before: IAutoMovieVector3 = first.value.position;
    const after: IAutoMovieVector3 = last.value.position;
    const velocity: IAutoMovieVector3 = person
      ? AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(frame.position, after),
          rate,
        )
      : AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(after, before),
          centred,
        );
    const acceleration: IAutoMovieVector3 = person
      ? AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.subtract(
              frame.position,
              AutoMovieEngineVector3.scale(after, 2),
            ),
            before,
          ),
          squared,
        )
      : AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.subtract(
              after,
              AutoMovieEngineVector3.scale(frame.position, 2),
            ),
            before,
          ),
          squared,
        );
    const value: SupportFrame = {
      support,
      position: frame.position,
      rotation: AutoMovieEngineQuaternion.normalize(frame.rotation),
      velocity,
      acceleration,
    };
    return errors.length === 0
      ? { success: true, value, ...notes }
      : { success: false, value, errors, ...notes };
  };
}
