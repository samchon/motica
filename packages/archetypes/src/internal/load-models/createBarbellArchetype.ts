import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBarbell } from "../../gym/AutoMovieArchetypeBarbell";
import { BARBELL_BANDS } from "./BARBELL_BANDS";
import { BARBELL_BETWEEN } from "./BARBELL_BETWEEN";
import { BARBELL_DISC } from "./BARBELL_DISC";
import { BARBELL_HAND } from "./BARBELL_HAND";
import { BARBELL_SHOULDER } from "./BARBELL_SHOULDER";
import { BARBELL_SLEEVE } from "./BARBELL_SLEEVE";
import { BARBELL_THICK } from "./BARBELL_THICK";
import { BARBELL_UNITS } from "./BARBELL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A weightlifting barbell: a steel bar with a sleeve at each end, and the discs
 * loaded on the sleeves when a load is given.
 */
export function createBarbellArchetype(
  params: AutoMovieArchetypeBarbell.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBarbell.Affordance,
  AutoMovieArchetypeBarbell.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBarbell.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBarbell.Dimension>(
      "barbell",
      BARBELL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBarbell.Kind = params.kind;
  if (!Object.hasOwn(BARBELL_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BARBELL_BANDS);
  const d: Partial<Record<AutoMovieArchetypeBarbell.Dimension, number>> =
    draw.dimensions(BARBELL_BANDS[kind], BARBELL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const half: number = d.length! / 2;
  const collar: number = BARBELL_BETWEEN / 2;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBarbell.Affordance,
    AutoMovieArchetypeBarbell.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: kind === "mens" ? "men's barbell" : "women's barbell",
    draw,
  });
  function along(
    x: number,
  ): ReturnType<typeof AutoMovieEngineVector3.create> {
    return AutoMovieEngineVector3.create(x, 0, 0);
  }

  // The shaft is laid in pieces, one centred on each hand's place, so the
  // collider nearest a grip is the shaft a hand closes on and never a disc.
  const hand: number = d.grip! / 2;
  const inner: number = Math.max(0, hand - BARBELL_HAND);
  const outer: number = Math.min(collar, hand + BARBELL_HAND);
  function shaft(id: string, from: number, to: number): void {
    if (to - from > 1e-6)
      builder.rod(id, d.diameter! / 2, along(from), along(to), {
        color: "#b8bcc2",
      });
  }
  shaft("shaft-middle", -inner, inner);
  for (const side of [1, -1] as const) {
    const name: string = side === 1 ? "left" : "right";
    shaft(
      `shaft-grip-${name}`,
      Math.min(side * inner, side * outer),
      Math.max(side * inner, side * outer),
    );
    shaft(
      `shaft-end-${name}`,
      Math.min(side * outer, side * collar),
      Math.max(side * outer, side * collar),
    );
    builder.rod(
      `sleeve-${name}`,
      BARBELL_SLEEVE / 2,
      along(side * collar),
      along(side * half),
      { color: "#b8bcc2" },
    );
    if (d.load! > 0)
      builder.rod(
        `discs-${name}`,
        BARBELL_DISC / 2,
        along(side * (collar + BARBELL_SHOULDER)),
        along(
          side *
            Math.min(
              half,
              collar +
                BARBELL_SHOULDER +
                d.load! * BARBELL_THICK,
            ),
        ),
        { color: "#2c2f33" },
      );
    builder.affordance({
      id: side === 1 ? "gripLeft" : "gripRight",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        along((side * d.grip!) / 2),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.diameter!,
      length: BARBELL_HAND,
    });
  }
  return { success: true, value: builder.build(d.mass! + 2 * d.load!) };
}
