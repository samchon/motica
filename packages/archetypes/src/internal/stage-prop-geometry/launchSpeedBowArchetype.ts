import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { BOW_KOOI } from "./BOW_KOOI";

/**
 * The provisional launch speed at a string travel, metres per second:
 * `bowLaunchSpeed`, under the explicit stroke-factor reinterpretation
 * documented by KOOI.
 */
export function launchSpeedBowArchetype(
  bow: AutoMovieArchetype<AutoMovieArchetypeBow.Affordance, AutoMovieArchetypeBow.Dimension>,
  mass: number,
  travel: number,
): number {
  if (mass <= 0)
    refuse(
      "mass",
      mass,
      "an arrow needs positive mass",
      "give the arrow's mass in kilograms above zero",
    );
  const draw: number | undefined = bow.dimensions.draw;
  if (draw === undefined)
    throw createArchetypeError({
      kind: "parameter",
      archetype: bow.archetype,
      axis: "draw",
      value: bow.name,
      reason: `no source read gives the ${bow.name}'s draw weight, so its stored energy is unknown`,
      fix: "launch from a bow whose draw weight is read",
    });
  if (draw <= 0)
    refuse(
      "draw",
      draw,
      "the bow needs a positive draw force",
      "give a sourced positive draw weight in newtons",
    );
  const stroke: number | undefined = bow.affordance("string").travel;
  if (stroke === undefined || stroke <= 0)
    refuse(
      "string",
      stroke,
      "the bow needs a positive string stroke",
      "declare the string's positive travel in metres",
    );
  if (travel < 0 || travel > stroke)
    throw createArchetypeError({
      kind: "parameter",
      archetype: bow.archetype,
      axis: "travel",
      value: travel,
      feasible: { kind: "range", minimum: 0, maximum: stroke, unit: "m" },
      reason: "a launch needs string travel inside the bow's stroke",
      fix: "give a travel from brace through the declared full draw",
    });

  // A longbow's and a crossbow's straight limbs take the straight-end bow's factor, a crossbow's provisionally.
  const q: number =
    bow.name === "longbow" || bow.name === "crossbow"
      ? BOW_KOOI.straight
      : BOW_KOOI.recurve;
  if (travel === 0) return 0;
  const share: number = travel / stroke;
  const force: number = q * draw;
  const full: number = force * stroke;
  const fraction: number = share ** (1 / q);
  const stored: number = full * fraction;
  const virtual: number =
    (BOW_KOOI.arrow * (1 - BOW_KOOI.efficiency)) /
    BOW_KOOI.efficiency;
  const squared: number = (2 * stored) / (mass + virtual);

  // A subnormal intermediate can lose precision even if a later factor
  // recovers its range. The least normal binary64 value is 2 to the -1022.
  const normal: number = 2 ** -1022;
  // An infinite square marks overflow of the energy quotient.
  const result: number =
    force < normal ||
    full < normal ||
    fraction < normal ||
    stored < normal ||
    squared < normal ||
    squared === Infinity
      ? Math.exp(
          (Math.log(2 * q) +
            Math.log(draw) +
            Math.log(stroke) -
            Math.log(mass + virtual)) /
            2 +
            (Math.log(travel) - Math.log(stroke)) / (2 * q),
        )
      : Math.sqrt(squared);
  // An infinite speed marks overflow of the closed form.
  if (result === Infinity)
    refuse(
      "speed",
      result,
      "the sampled speed is outside the representable range",
      "use animation values with a representable speed",
    );
  return result;

  /**
   * Keep invalid physical inputs in the public structured refusal contract.
   */
  function refuse(
    axis: string,
    value: number | undefined,
    reason: string,
    fix: string,
  ): never {
    throw createArchetypeError({
      kind: "parameter",
      archetype: bow.archetype,
      axis,
      value,
      reason,
      feasible: null,
      fix,
    });
  }
}
