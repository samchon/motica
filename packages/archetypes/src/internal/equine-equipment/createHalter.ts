import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeHalter } from "../../animals/AutoMovieArchetypeHalter";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { EQUINE_HALTER_MASS } from "./EQUINE_HALTER_MASS";
import { EQUINE_HALTER_NOSEBAND } from "./EQUINE_HALTER_NOSEBAND";
import { EQUINE_HALTER_STRAP } from "./EQUINE_HALTER_STRAP";
import { refuseEquipmentLength } from "./refuseEquipmentLength";

/**
 * A halter fitted to one equid's head: a crown loop behind the poll, a noseband
 * loop round the nose and a cheek strap down each side between them.
 *
 * The halter is built in its head's own frame, the frame its `seat` names: the
 * origin at the poll, `+Y` along the head from the poll to the nose, `+X` to
 * the animal's left. Each loop is four flat straps round a square that just
 * clears the head's radius, so the halter sits on the head it was fitted to
 * without passing into it; a halter is sized to its horse (Schockemöhle's
 * Fremont lists an 11.5 in noseband and 27 in crown for a full horse, a cob's
 * smaller), and the fit here is that sizing made exact. `grip` is the crown's
 * top, where a hand carries the halter. Strap width and thickness, the
 * noseband's place and the mass are authored.
 * @param head The head it is fitted to: the head capsule's length from poll to
 * nose and its radius, metres.
 * @param params The model's id.
 * @returns The halter or independent findings about its sizing inputs.
 */
export function createHalter(
  head: AutoMovieArchetypeHalter.IHead,
  params: AutoMovieArchetypeHalter.IParams = {},
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeHalter.Affordance, never> {
  const errors = (["length", "radius"] as const)
    .filter((axis) => !Number.isFinite(head[axis]) || head[axis] <= 0)
    .map((axis) => refuseEquipmentLength("halter", `head.${axis}`, head[axis], 0));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const draw: AutoMovieArchetypeDrawSession<never> =
    new AutoMovieArchetypeDrawSession<never>("halter", {}, undefined, {});
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHalter.Affordance,
    never
  > = new AutoMovieArchetypeBuilder({
    material: "leather",
    id: params.id,
    name: "halter",
    draw,
  });
  const a: number = head.radius + EQUINE_HALTER_STRAP.thickness / 2;
  const side: number = 2 * a + EQUINE_HALTER_STRAP.thickness;
  function loop(name: string, y: number): void {
    for (const sign of [1, -1]) {
      builder.box(
        `${name}-${sign > 0 ? "ventral" : "dorsal"}`,
        AutoMovieEngineVector3.create(
          side,
          EQUINE_HALTER_STRAP.width,
          EQUINE_HALTER_STRAP.thickness,
        ),
        AutoMovieEngineVector3.create(0, y, sign * a),
        { color: "#5a3a22" },
      );
      builder.box(
        `${name}-${sign > 0 ? "left" : "right"}`,
        AutoMovieEngineVector3.create(
          EQUINE_HALTER_STRAP.thickness,
          EQUINE_HALTER_STRAP.width,
          2 * a,
        ),
        AutoMovieEngineVector3.create(sign * a, y, 0),
        { color: "#5a3a22" },
      );
    }
  }
  const nose: number = EQUINE_HALTER_NOSEBAND * head.length;
  loop("crown", 0);
  loop("noseband", nose);
  for (const sign of [1, -1])
    builder.box(
      `cheek-${sign > 0 ? "left" : "right"}`,
      AutoMovieEngineVector3.create(EQUINE_HALTER_STRAP.thickness, nose, EQUINE_HALTER_STRAP.width),
      AutoMovieEngineVector3.create(sign * a, nose / 2, 0),
      { color: "#5a3a22" },
    );
  const top: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    0,
    -a - EQUINE_HALTER_STRAP.thickness / 2,
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      top,
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: EQUINE_HALTER_STRAP.thickness,
  });
  builder.affordance({
    id: "seat",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(EQUINE_HALTER_MASS) };
}
