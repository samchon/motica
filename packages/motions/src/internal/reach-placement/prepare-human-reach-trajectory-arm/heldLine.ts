import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * A held prop's line from one site to another, a unit vector in the holding
 * hand's frame at the entry.
 */
export function heldLine(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  prop: string,
  axis: IAutoMovieMotionHumanEffector.IAxis,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  function site(id: string): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    return AutoMovieMotionHumanFrame.prepareAtResult(context, {
      target: { type: "site", entity: prop, site: id },
    })(0);
  }
  const hand: ReturnType<typeof site> = AutoMovieMotionHumanFrame.prepareAtResult(context, {
    target: { type: "link", link: side === "left" ? "leftHand" : "rightHand" },
  })(0);
  if (!hand.success) return hand;
  const to: ReturnType<typeof site> = site(axis.to);
  if (!to.success) return withContactWarnings(to, hand);
  const from: ReturnType<typeof site> = site(axis.from);
  if (!from.success) return withContactWarnings(from, hand, to);
  const value: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(hand.value.rotation),
      AutoMovieEngineVector3.subtract(to.value.position, from.value.position),
    ),
  );
  return withContactWarnings({ success: true, value }, hand, to, from);
}
