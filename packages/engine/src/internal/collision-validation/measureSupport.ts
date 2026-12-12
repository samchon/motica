import type {
  IAutoMoviePlacedContact,
  IAutoMoviePlacedContactSupportProps,
  IAutoMovieVector3,
} from "@automovie/interface";

import { inverse } from "../rotation/quaternion/inverse";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { subtract } from "../vectors/vector3/subtract";
import { localPosition } from "./localPosition";
import { refusePlacedContact } from "./refusePlacedContact";
import { validateFrame } from "./validateFrame";

/**
 * Measure a support sample: express the observed point in the support's rigid
 * frame, then compare its local Y offset from the anchor with the gap limit and
 * its XZ offset with the slip limit, both in metres.
 */
export function measureSupport(
  props: IAutoMoviePlacedContactSupportProps,
  sample: IAutoMoviePlacedContact.ISupportSample,
): IAutoMoviePlacedContact.IResult {
  const { path, maxGap, maxSlip } = props;
  const collector: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  validateFrame(sample.frame, `${path}.frame`, "support frame", collector);
  collector.range(`${path}.maxGap`, maxGap, 0, Infinity, "normal gap limit");
  collector.range(
    `${path}.maxSlip`,
    maxSlip,
    0,
    Infinity,
    "tangential slip limit",
  );
  if (collector.items.length !== 0)
    return refusePlacedContact(collector.items);

  const local: IAutoMovieVector3 = localPosition(
    sample.point,
    sample.frame.position,
    inverse(sample.frame.rotation),
  );
  const delta: IAutoMovieVector3 = subtract(local, sample.anchor);
  const gap: number = delta.y;
  const slip: number = Math.hypot(delta.x, delta.z);
  if (Math.abs(gap) === Infinity || Math.abs(slip) === Infinity) {
    collector.range(
      `${path}.gap`,
      gap,
      -Number.MAX_VALUE,
      Number.MAX_VALUE,
      "signed support gap in metres",
    );
    collector.range(
      `${path}.slip`,
      slip,
      0,
      Number.MAX_VALUE,
      "tangential support slip in metres",
    );
    return refusePlacedContact(collector.items);
  }
  collector.range(
    `${path}.gap`,
    gap,
    -maxGap,
    maxGap,
    "signed support gap in metres",
  );
  collector.range(
    `${path}.slip`,
    slip,
    0,
    maxSlip,
    "tangential support slip in metres",
  );
  return {
    success: true,
    value: { type: "measured", kind: "support", local, gap, slip, violations: collector.items },
  };
}
