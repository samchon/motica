import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

/**
 * Measure a shared axle, reporting faults on each available contact.
 *
 * A missing wheel has already been reported by its binding. The other
 * wheel still has its own clearance and axis.
 */
export function measureTowingAxle(
  left: IAutoMovieAffordance | null,
  right: IAutoMovieAffordance | null,
  report: (contact: IAutoMovieAffordance, reason: string, fix: string) => void,
): IAutoMovieVector3 | null {
  let valid: boolean = true;
  for (const contact of [left, right]) {
    if (contact === null) continue;
    if (contact.frame.translation.y <= 0) {
      report(contact, "Towing requires actual wheel centres with positive ground clearance",
        "place the wheel centre above the ground by its rolling radius");
      valid = false;
    }
    const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(contact.frame, "y");
    if (
      contact.kind !== "knob" ||
      Math.abs(Math.abs(axis.x) - 1) > 64 * Number.EPSILON ||
      Math.abs(axis.y) > 64 * Number.EPSILON ||
      Math.abs(axis.z) > 64 * Number.EPSILON
    ) {
      report(contact, "Declared towing wheel spins must rotate about the transverse axle",
        "use a wheel spin contact with its local Y axis along the cart's X axis");
      valid = false;
    }
  }
  if (left === null || right === null) return null;
  const a: IAutoMovieVector3 = left.frame.translation;
  const b: IAutoMovieVector3 = right.frame.translation;
  const scale: number = Math.max(
    Math.abs(a.x), Math.abs(a.y), Math.abs(a.z),
    Math.abs(b.x), Math.abs(b.y), Math.abs(b.z),
  );
  if (
    Math.abs(a.y - b.y) > 64 * Number.EPSILON * scale ||
    Math.abs(a.z - b.z) > 64 * Number.EPSILON * scale ||
    a.x === b.x
  ) {
    report(right, "The declared towing wheels must share one transverse axle",
      "align " + right.id + " with " + left.id + " in height and depth and leave a positive track width");
    return null;
  }
  if (!valid) return null;
  return { x: a.x / 2 + b.x / 2, y: a.y / 2 + b.y / 2, z: a.z / 2 + b.z / 2 };
}
