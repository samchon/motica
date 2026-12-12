import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeJavelin } from "../../sport/AutoMovieArchetypeJavelin";
import { JAVELIN_BANDS } from "./JAVELIN_BANDS";
import { JAVELIN_CORD } from "./JAVELIN_CORD";
import { JAVELIN_CORD_WIDTH } from "./JAVELIN_CORD_WIDTH";
import { JAVELIN_UNITS } from "./JAVELIN_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A competition javelin, the men's or the women's. */
export function createJavelinArchetype(
  params: AutoMovieArchetypeJavelin.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeJavelin.Affordance,
  AutoMovieArchetypeJavelin.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeJavelin.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeJavelin.Dimension>(
      "javelin",
      JAVELIN_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeJavelin.Kind = params.kind;
  if (!Object.hasOwn(JAVELIN_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, JAVELIN_BANDS);
  const d: Record<AutoMovieArchetypeJavelin.Dimension, number> =
    draw.dimensions(JAVELIN_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeJavelin.Affordance,
    AutoMovieArchetypeJavelin.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `${kind}'s javelin`,
    draw,
  });
  const cord: number = d.diameter + 2 * JAVELIN_CORD;
  const width: number = JAVELIN_CORD_WIDTH[kind];
  // The shaft in two lengths meeting at the drawn centre of gravity, their mass shares chosen so the whole balances there as the rule places it: the fore length's middle is `balance / 2` from the point and the aft's `(balance + length) / 2`, so the aft carries `balance / length` of the mass and the fore the rest; the cord sits on the balance point and carries none, its mass unread.
  const aft: number = d.balance / d.length;
  builder.rod(
    "shaft",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.balance, 0),
    { color: "#c9ccd1", share: 1 - aft },
  );
  builder.rod(
    "tail",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, d.balance, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    { color: "#c9ccd1", share: aft },
  );
  builder.rod(
    "cord",
    cord / 2,
    AutoMovieEngineVector3.create(0, d.balance - width / 2, 0),
    AutoMovieEngineVector3.create(0, d.balance + width / 2, 0),
    { color: "#2c2f33", share: 0 },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.balance, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: cord,
    length: width,
  });
  builder.affordance({
    id: "point",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
