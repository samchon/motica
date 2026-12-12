import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieGripKind,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { humanContactFreedom } from "../contact-freedom/humanContactFreedom";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import type { IHumanGripOnGrip } from "./IHumanGripOnGrip";
import type { IHumanGripOnHeld } from "./IHumanGripOnHeld";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * A hand holding a prop's affordance, read at a film second from the prop's
 * displayed frame: the one source a holding law asks for where the hand goes,
 * how it is turned, what it may turn and slide freely, and how wide it opens on
 * the way. The grip socket lies on the affordance point with the palm facing
 * into the part along its approach and the wrapped axis along the fingers'
 * forward (`humanGraspHand`, `AutoMovieAffordanceKind`'s convention); the
 * contact is the grasped part's centre carried into the closed hand's frame,
 * so a free turn about the wrapped axis turns the hand about the part
 * (`humanContactFreedom`). The goal is exact: a grip the arm
 * cannot reach is refused with its shortfall. The digits' closure and the
 * alternatives among grips are the grasp's own (`HumanGrasp`) and are added by
 * its owner.
 */

/**
 * The grip at a second.
 * Parameter context: The action's context, for the prop.
 * Parameter body: The body.
 * Parameter grip: The prop, its affordance, the hand and the grip.
 * Returns: The reader of the arm's goal, its target and the opening at a film
 * second.
 * Refuses, on the axis "affordance", when the prop declares no such
 * affordance.
 */
export function prepareHumanGripOnAt(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop"> & Partial<Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">>,
  body: IAutoMovieMotionHumanBody,
  grip: IHumanGripOnGrip,
  filmTime?: number,
): IAutoMovieResult<(t: number) => IGripSample, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(
    filmTime === undefined ? context : { prop: (name: string): ReturnType<typeof context.prop> => context.prop(name), offset: filmTime },
    grip.subject,
  );
  if (!bound.success) return bound;
  const reader: ReturnType<typeof context.prop> = bound.value;
  const affordance: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (a: IAutoMovieAffordance): boolean => a.id === grip.affordance,
  );
  if (affordance === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "affordance",
      value: grip.affordance,
      feasible: null,
      reason: `the prop ${grip.subject} declares no affordance ${grip.affordance}`,
      fix: "name an affordance the prop declares",
    }, filmTime);
  const model: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(reader.prop, affordance, filmTime);
  if (!model.success) return model;
  const hand: ReturnType<typeof prepareHumanGraspHand> = prepareHumanGraspHand(
    body,
    grip.side,
  );
  const value: (t: number) => IGripSample = (t: number): IGripSample => {
    const sampled: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
      readHumanValidation(
        { offset: t, subject: context.subject ?? "" },
        (): IAutoMovieRigidTransform => reader.frame(t),
      );
    if (!sampled.success) return sampled;
    const target: IAutoMovieMotionHumanGrasp.ITarget = model.value.at(sampled.value);
    const wrist: IAutoMovieMotionHumanHand.IWrist = hand(target);
    const kind: AutoMovieGripKind = grip.kind ?? target.grip;
    const held: IHumanGripOnHeld = {
      // The hand holds the part: a contact, met exactly or refused with its
      // shortfall, never clamped short of it (`IAutoMovieHumanLimbGoal.reach`).
      goal: {
        reach: "exact",
        point: wrist.point,
        rotation: wrist.rotation,
        bend: grip.bend,
        contact: AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(wrist.rotation),
          AutoMovieEngineVector3.subtract(target.point, wrist.point),
        ),
        freedom: humanContactFreedom({
          body,
          side: grip.side,
          affordance,
          grip: kind,
          axis: target.axis,
          hand: wrist.rotation,
        }),
      },
      target,
      aperture: target.width,
    };
    return { ...sampled, value: held };
  };
  return { ...model, value };
}

type IGripSample = IAutoMovieResult<IHumanGripOnHeld, IAutoMovieMotionError, null>;
