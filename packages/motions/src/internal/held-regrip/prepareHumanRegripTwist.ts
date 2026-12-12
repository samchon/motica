import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanRegripLine } from "./IHumanRegripLine";
import { humanRegripStill } from "./humanRegripStill";
import { prepareHumanRegripLine } from "./prepareHumanRegripLine";
import { prepareHumanRegripShape } from "./prepareHumanRegripShape";

/**
 * A twist's arm goal at a progress: the hand turned rigidly about the axis
 * line of the prop's site `axis` (its +X), right-handed, by `angle` degrees
 * times the minimum-jerk progress. The axis point is the goal's contact, so
 * where the wrist cannot meet the rotation the axis stays put and the
 * rotation gives way.
 *
 * Returns the missing prop or site with the second of the attempted twist.
 */
export function prepareHumanRegripTwist(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  prop: string,
  axis: string,
  angle: number,
): IAutoMovieResult<(ratio: number) => IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!read.success) return read;
  const line: ReturnType<typeof prepareHumanRegripLine> = prepareHumanRegripLine(read.value.prop, axis, context.offset);
  if (!line.success) return withContactWarnings(line, read);
  const frame: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
    readHumanValidation(context, (): IAutoMovieRigidTransform => read.value.frame(context.offset));
  if (!frame.success) return withContactWarnings(frame, read, line);
  const found: IHumanRegripLine = line.value(frame.value);
  const { hand, goal }: ReturnType<typeof humanRegripStill> = humanRegripStill(context, side);
  // The goal turns about a world line: the preceding grasp's elbow choice
  // and joint reference would compete with the rotation that keeps it.
  const {
    reference: _reference,
    elbow: _elbow,
    on: _on,
    clearanceOn: _clearanceOn,
    ...twisting
  }: IAutoMovieHumanLimbGoal = goal;
  const contact: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(hand.rotation),
    AutoMovieEngineVector3.subtract(found.pivot, hand.position),
  );
  const orbit: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    hand.position,
    found.pivot,
  );
  const turning: (angleDeg: number) => IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    found.direction,
  );
  const shape: (ratio: number) => number = prepareHumanRegripShape();
  return withContactWarnings({ ...frame, value }, read, line);
  function value(ratio: number): IAutoMovieHumanLimbGoal {
    const turn: IAutoMovieQuaternion = turning(angle * shape(ratio));
    return {
      ...twisting,
      contact,
      point: AutoMovieEngineVector3.add(
        found.pivot,
        AutoMovieEngineQuaternion.rotateVector(turn, orbit),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(turn, hand.rotation),
      ),
    };
  }
}
