import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { ArchetypeTowingSupport } from "./ArchetypeTowingSupport";
import { measureTowingAxle } from "./measureTowingAxle";

/** Bind the actual wheel pairs and admit every declared axle before a tow. */
export function towingCartArchetype(
  cart: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>,
): AutoMovieArchetype.IAdmission<ArchetypeTowingSupport<AutoMovieArchetypeCart.Affordance>> {
  const errors: IAutoMovieArchetypeError[] = [];
  const warnings: IAutoMovieArchetypeError[] = [];
  const steering: IAutoMovieAffordance | undefined = cart.affordances.find(
    (site: IAutoMovieAffordance): boolean => site.id === "frontAxle",
  );
  if (steering === undefined) {
    const axle: IAutoMovieVector3 | null = pair("leftSpin", "rightSpin");
    return axle === null
      ? { success: false, value: null, errors, warnings }
      : { success: true, value: { kind: "singleAxle", axle }, warnings };
  }
  const front: IAutoMovieVector3 | null = pair("frontLeftSpin", "frontRightSpin");
  const pivot: IAutoMovieVector3 = steering.frame.translation;
  if (front !== null && (front.x !== pivot.x || front.y !== pivot.y || front.z !== pivot.z))
    report(steering, "The actual front steering pivot must lie on the declared wheel axle",
      "align the steering contact with the two front wheel centres");
  const axle: IAutoMovieVector3 | null = pair("rearLeftSpin", "rearRightSpin");
  if (front === null || axle === null || errors.length !== 0)
    return { success: false, value: null, errors, warnings };
  return {
    success: true,
    value: {
      kind: "fixedGround",
      axle,
      front: { pivot: { ...pivot }, turn: "frontAxle" },
      pitch: "drawbarPitch",
    },
    warnings,
  };

  function report(contact: IAutoMovieAffordance, reason: string, fix: string): void {
    errors.push(createArchetypeError({
      kind: "affordance",
      archetype: cart.archetype,
      axis: "affordance",
      path: contact.id,
      value: contact.frame,
      reason,
      fix,
    }));
  }

  function wheel(id: AutoMovieArchetypeCart.Affordance): IAutoMovieAffordance | null {
    const read: ReturnType<typeof cart.affordanceResult> = cart.affordanceResult(id);
    warnings.push(...(read.warnings ?? []));
    if (!read.success) {
      errors.push(...read.errors);
      return null;
    }
    return read.value;
  }

  function pair(
    left: AutoMovieArchetypeCart.Affordance,
    right: AutoMovieArchetypeCart.Affordance,
  ): IAutoMovieVector3 | null {
    return measureTowingAxle(wheel(left), wheel(right), report);
  }
}
