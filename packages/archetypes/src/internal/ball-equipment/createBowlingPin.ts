import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { BOWLING_PIN_CROWN } from "./BOWLING_PIN_CROWN";
import { BOWLING_PIN_PROFILE } from "./BOWLING_PIN_PROFILE";
import type { IBowlingPinParams } from "./IBowlingPinParams";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A ten-pin bowling pin standing at its own base origin, so ten independent
 * instances can move after a hit.
 *
 * @param params Optional pin id, distinct across the rack.
 * @param seed Seed for mass.
 * @returns The pin, including its base and the widest part to use as targets.
 */
export function createBowlingPin(
  params: IBowlingPinParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<"base" | "belly", "mass"> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"mass"> =
    new AutoMovieArchetypeDrawSession("bowlingPin", { mass: "kg" }, seed, {}, errors);
  const { mass }: Record<"mass", number> = draw.dimensions({
    mass: AutoMovieArchetypeBand.of(
      "kg",
      54 * AutoMovieArchetypeUnits.OUNCE,
      58 * AutoMovieArchetypeUnits.OUNCE,
      "USBC Bowling Pin Measurements, 3 lb 6 oz to 3 lb 10 oz",
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<"base" | "belly", "mass"> =
    new AutoMovieArchetypeBuilder({
      material: "wood",
      id: params.id,
      name: "ten-pin bowling pin",
      draw,
    });
  const rings: IAutoMovieVector3[][] = [...BOWLING_PIN_PROFILE, ...BOWLING_PIN_CROWN].map(
    ([height, diameter]): IAutoMovieVector3[] =>
      Array.from(
        { length: 12 },
        (_: unknown, index: number): IAutoMovieVector3 => {
          const angle: number = (index * Math.PI) / 6;
          const radius: number = (diameter * AutoMovieArchetypeUnits.INCH) / 2;
          return AutoMovieEngineVector3.create(
            radius * Math.cos(angle),
            height * AutoMovieArchetypeUnits.INCH,
            radius * Math.sin(angle),
          );
        },
      ),
  );
  rings.forEach((ring: IAutoMovieVector3[], index: number): void => {
    const below: IAutoMovieVector3[] | undefined = rings[index - 1];
    if (below !== undefined)
      builder.convex(`section-${index}`, [...below, ...ring], undefined, {
        color: index === 9 || index === 11 ? "#b12731" : "#f7f2e9",
      });
  });
  builder.affordance({
    id: "base",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "belly",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 4.5 * AutoMovieArchetypeUnits.INCH, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(mass) };
}
