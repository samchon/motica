import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeHobble } from "../../animals/AutoMovieArchetypeHobble";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { EQUINE_HOBBLE_CUFF } from "./EQUINE_HOBBLE_CUFF";
import { EQUINE_HOBBLE_MASS } from "./EQUINE_HOBBLE_MASS";
import { EQUINE_HOBBLE_STRAP } from "./EQUINE_HOBBLE_STRAP";
import { emitAnnularFitting } from "./emitAnnularFitting";
import { prepareAnnularFitting } from "./prepareAnnularFitting";
import { refuseEquipmentLength } from "./refuseEquipmentLength";

/**
 * A fore hobble: a cuff round each foreleg's cannon and a strap between them.
 *
 * Each cuff is a short ring round the cannon along the leg's axis (`+Y`). The
 * inner radius fits the cannon and the leather extends outward; at rest the
 * cuffs' middles stand the strap's length apart along `+X`, the left at `+X`.
 * The strap is a span from the inner side of one cuff to the inner side of the
 * other, its rest length the strap's length less the two cuffs' radii, so the
 * cuffs' middles never stand farther apart than the strap's length while it is
 * not drawn past its rest length, and a pose that draws it shorter reports it
 * slack. The cuffs are posed onto a hobbled equid's forelegs by
 * `AutoMovieArchetypeEquineHobble`. The cuff's width and thickness, the strap's
 * radius and the mass are authored.
 * @param cannon The radius of the cannon the cuffs close round, metres.
 * @param params The strap's length and the model's id.
 * @returns The fitted hobble or findings about its sizing inputs.
 */
export function createHobble(
  cannon: number,
  params?: AutoMovieArchetypeHobble.IParams,
): AutoMovieArchetype.IConstruction<never, never> {
  const errors: IAutoMovieArchetypeError[] = [];
  const validCannon = Number.isFinite(cannon) && cannon > 0;
  if (!validCannon) errors.push(refuseEquipmentLength("hobble", "cannon", cannon, 0));
  const ring = validCannon ? cannon + EQUINE_HOBBLE_CUFF.thickness : 0;
  const minimum = 2 * ring;
  const strap: number | undefined = params?.strap;
  if (strap === undefined || !Number.isFinite(strap) || strap <= minimum)
    errors.push(refuseEquipmentLength("hobble", "strap", strap, minimum));
  if (strap === undefined || errors.length > 0) return refusedArchetypeConstruction(errors);
  const draw: AutoMovieArchetypeDrawSession<never> =
    new AutoMovieArchetypeDrawSession<never>("hobble", {}, undefined, {});
  const builder: AutoMovieArchetypeBuilder<never, never> =
    new AutoMovieArchetypeBuilder({
      material: "leather",
      id: params?.id,
      name: "hobble",
      draw,
    });
  const half: number = strap / 2;
  const wall: readonly AutoMovieArchetypeConvexCell.ICell[] =
    prepareAnnularFitting(cannon, ring, EQUINE_HOBBLE_CUFF.width);
  for (const [id, x] of [
    ["leftCuff", half],
    ["rightCuff", -half],
  ] as const)
    emitAnnularFitting(
      builder,
      id,
      wall,
      AutoMovieEngineVector3.create(x, -EQUINE_HOBBLE_CUFF.width / 2, 0),
      AutoMovieEngineVector3.create(x, EQUINE_HOBBLE_CUFF.width / 2, 0),
      "#4a2f1b",
    );
  builder.span(
    "strap",
    builder.anchor(
      "leftCuff",
      AutoMovieEngineVector3.create(half - ring, 0, 0),
    ),
    builder.anchor(
      "rightCuff",
      AutoMovieEngineVector3.create(-half + ring, 0, 0),
    ),
    EQUINE_HOBBLE_STRAP,
    { color: "#4a2f1b" },
    strap - 2 * ring,
  );
  return { success: true, value: builder.build(EQUINE_HOBBLE_MASS) };
}
