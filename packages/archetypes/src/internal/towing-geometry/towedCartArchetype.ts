import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { ICartAxleWheels } from "../wheeled-carriages/ICartAxleWheels";
import { towingCartArchetype } from "./towingCartArchetype";

/** Read a tow sheet from the coupling and the cart's admitted rolling support. */
export function towedCartArchetype(
  cart: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>,
): AutoMovieArchetype.IAdmission<IAutoMovieVehicle.ITowed<AutoMovieArchetypeCart.Affordance>> {
  const hitch: ReturnType<typeof cart.affordanceResult> = cart.affordanceResult("coupling");
  const support: ReturnType<typeof towingCartArchetype> = towingCartArchetype(cart);
  const warnings: IAutoMovieArchetypeError[] = [
    ...(hitch.warnings ?? []), ...(support.warnings ?? []),
  ];
  if (!hitch.success || !support.success)
    return {
      success: false, value: null, warnings,
      errors: [...(hitch.success ? [] : hitch.errors), ...(support.success ? [] : support.errors)],
    };
  const coupling: IAutoMovieVector3 = { ...hitch.value.frame.translation };
  const axle: IAutoMovieVector3 = support.value.axle;
  if (support.value.kind === "singleAxle")
    return {
      success: true, warnings,
      value: { type: "towed", coupling, ...wheels("leftSpin", "rightSpin", axle) },
    };
  const { pivot, turn }: typeof support.value.front = support.value.front;
  const steering: ReturnType<typeof cart.affordanceResult> = cart.affordanceResult(turn);
  warnings.push(...(steering.warnings ?? []));
  if (!steering.success) return { ...steering, warnings };
  const lock: number | undefined = steering.value.travel;
  if (lock === undefined || !(lock > 0))
    return {
      success: false, value: null, warnings,
      errors: [createArchetypeError({
        kind: "articulation", axis: turn, path: turn + ".travel",
        archetype: cart.archetype, value: lock,
        reason: "The front axle declares no positive steering lock",
        fix: "give the steering articulation its measured travel in degrees",
      })],
    };
  const pitched: boolean = cart.affordances.some(
    (site: IAutoMovieAffordance): boolean => site.id === "drawbarPitch",
  );
  return {
    success: true, warnings,
    value: {
      type: "towed", coupling,
      ...wheels("rearLeftSpin", "rearRightSpin", axle),
      front: {
        pivot, turn, lock,
        ...(pitched ? { pitch: "drawbarPitch" as const } : {}),
        wheels: wheels("frontLeftSpin", "frontRightSpin", pivot).wheels,
      },
    },
  };

  function wheels(
    left: AutoMovieArchetypeCart.Affordance,
    right: AutoMovieArchetypeCart.Affordance,
    centre: IAutoMovieVector3,
  ): ICartAxleWheels {
    return { axle: centre, wheels: [{ spin: left, radius: centre.y }, { spin: right, radius: centre.y }] };
  }
}
