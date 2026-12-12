import {
  IAutoMovieVector3,
  type IAutoMoviePlacedContact,
  type IAutoMoviePlacedContactGripProps,
  type IAutoMovieQuaternion,
} from "@automovie/interface";

import { angle as quaternionAngle } from "../rotation/quaternion/angle";
import { inverse } from "../rotation/quaternion/inverse";
import { multiply } from "../rotation/quaternion/multiply";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { distance as vectorDistance } from "../vectors/vector3/distance";
import { localPosition } from "./localPosition";
import { refusePlacedContact } from "./refusePlacedContact";
import { validateFrame } from "./validateFrame";

/**
 * Measure a grip sample: express the prop's frame in the hand's frame, then
 * compare its distance and shortest rotation from the expected relative frame
 * with the limits, in metres and radians.
 */
export function measureGrip(
  props: IAutoMoviePlacedContactGripProps,
  sample: IAutoMoviePlacedContact.IGripSample,
): IAutoMoviePlacedContact.IResult {
  const { path, maxDistance, maxAngle } = props;
  const collector: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  validateFrame(sample.hand, `${path}.hand`, "grip socket", collector);
  validateFrame(sample.prop, `${path}.prop`, "held prop", collector);
  validateFrame(
    sample.expected,
    `${path}.expected`,
    "expected grip offset",
    collector,
  );
  collector.range(
    `${path}.maxDistance`,
    maxDistance,
    0,
    Infinity,
    "grip separation limit",
  );
  collector.range(`${path}.maxAngle`, maxAngle, 0, Math.PI, "grip angle limit");
  if (collector.items.length !== 0)
    return refusePlacedContact(collector.items);

  const inverseHand: IAutoMovieQuaternion = inverse(sample.hand.rotation);
  const position: IAutoMovieVector3 = localPosition(
    sample.prop.position,
    sample.hand.position,
    inverseHand,
  );
  const rotation: IAutoMovieQuaternion = multiply(
    inverseHand,
    sample.prop.rotation,
  );
  const distance: number = vectorDistance(position, sample.expected.position);
  const angle: number = quaternionAngle(rotation, sample.expected.rotation);
  if (Math.abs(distance) === Infinity || Math.abs(angle) === Infinity) {
    collector.range(
      `${path}.distance`,
      distance,
      0,
      Number.MAX_VALUE,
      "grip separation in metres",
    );
    collector.range(
      `${path}.angle`,
      angle,
      0,
      Math.PI,
      "grip angle in radians",
    );
    return refusePlacedContact(collector.items);
  }
  collector.range(
    `${path}.distance`,
    distance,
    0,
    maxDistance,
    "grip separation in metres",
  );
  collector.range(`${path}.angle`, angle, 0, maxAngle, "grip angle in radians");
  return {
    success: true,
    value: { type: "measured", kind: "grip", distance, angle, violations: collector.items },
  };
}
