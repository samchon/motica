import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDominance,
  IAutoMovieMotionHumanGuard,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_GUARD_LEVEL_TOLERANCE } from "./HUMAN_GUARD_LEVEL_TOLERANCE";

/**
 * Read the leading foot and stance alignment from the entry ankles of the feet
 * that bear. Feet level across the heading lead with the foot opposite the
 * dominant hand, the rear hand the power hand (orthodox for a right-hander,
 * southpaw for a left-hander); the left foot without a dominance. With one
 * foot planted and the other lifted (a chambered kick, a step in flight),
 * only the planted foot stands the stance: the lifted foot leads, and the
 * line is the heading with no length. With neither planted, both ankles are
 * read.
 */
export function readHumanGuardStance(
  context: {
    entry: {
      posture: Pick<IAutoMovieMotionHumanActionContext["entry"]["posture"], "yaw">;
      feet: Record<
        AutoMovieHumanSide,
        Pick<IAutoMovieMotionHumanActionContext["entry"]["feet"]["left"], "ankle" | "planted">
      >;
    };
    dominance?: Pick<IAutoMovieMotionHumanDominance, "hand">;
  },
): IAutoMovieMotionHumanGuard.IStance {
  const heading: IAutoMovieVector3 = AutoMovieEngineVector3.fromHeading(
    context.entry.posture.yaw,
  );
  if (context.entry.feet.left.planted !== context.entry.feet.right.planted) {
    const lead: AutoMovieHumanSide = context.entry.feet.left.planted
      ? "right"
      : "left";
    return {
      lead,
      rear: lead === "left" ? "right" : "left",
      line: heading,
      length: 0,
    };
  }
  const apart: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    context.entry.feet.right.ankle,
    context.entry.feet.left.ankle,
  );
  const ahead: number = AutoMovieEngineVector3.dot(apart, heading);
  const level: boolean = Math.abs(ahead) <= HUMAN_GUARD_LEVEL_TOLERANCE;
  const lead: AutoMovieHumanSide = level
    ? context.dominance?.hand === "left"
      ? "right"
      : "left"
    : ahead > 0
      ? "right"
      : "left";
  const span: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    { x: apart.x, y: 0, z: apart.z },
    lead === "right" ? 1 : -1,
  );
  const length: number = AutoMovieEngineVector3.length(span);
  return {
    lead,
    rear: lead === "left" ? "right" : "left",
    line: level || length === 0
      ? heading
      : AutoMovieEngineVector3.scale(span, 1 / length),
    length,
  };
}
