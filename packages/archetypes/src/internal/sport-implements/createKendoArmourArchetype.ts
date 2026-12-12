import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeKendoArmour } from "../../sport/AutoMovieArchetypeKendoArmour";
import type { IKendoArmourPaint } from "./IKendoArmourPaint";
import { KENDO_ARMOUR_BANDS } from "./KENDO_ARMOUR_BANDS";
import { KENDO_ARMOUR_PAD } from "./KENDO_ARMOUR_PAD";
import { KENDO_ARMOUR_UNITS } from "./KENDO_ARMOUR_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A piece of kendo armour (bogu), worn on one body region: the helmet (`men`),
 * the trunk protector (`do`), the padded gauntlet (`kote`) or the waist flaps
 * (`tare`).
 */
export function createKendoArmourArchetype(
  params: AutoMovieArchetypeKendoArmour.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKendoArmour.Affordance,
  AutoMovieArchetypeKendoArmour.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeKendoArmour.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeKendoArmour.Dimension>(
      "kendoArmour",
      KENDO_ARMOUR_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeKendoArmour.Kind = params.kind;
  if (!Object.hasOwn(KENDO_ARMOUR_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, KENDO_ARMOUR_BANDS);
  const d: Record<AutoMovieArchetypeKendoArmour.Dimension, number> =
    draw.dimensions(KENDO_ARMOUR_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeKendoArmour.Affordance,
    AutoMovieArchetypeKendoArmour.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: `kendo ${kind}`,
    draw,
  });
  const indigo: IKendoArmourPaint = { color: "#27304a" };
  const lacquer: IKendoArmourPaint = { color: "#2b1d1a" };
  const metal: IKendoArmourPaint = { color: "#a7abb0" };

  if (kind === "men") {
    // A shell around the head, the grille before the face, the side and
    // back flaps over the shoulders and the throat flap under the grille.
    const radius: number = d.width / 2;
    const centre: number = d.height - radius;
    builder.ball(
      "shell",
      radius,
      AutoMovieEngineVector3.create(0, centre, 0),
      indigo,
    );
    builder.box(
      "grille",
      AutoMovieEngineVector3.create(
        0.8 * d.width,
        0.5 * d.height,
        KENDO_ARMOUR_PAD,
      ),
      AutoMovieEngineVector3.create(
        0,
        centre - 0.1 * d.height,
        d.depth / 2 - KENDO_ARMOUR_PAD / 2,
      ),
      metal,
    );
    builder.box(
      "flaps",
      AutoMovieEngineVector3.create(
        1.3 * d.width,
        0.12 * d.height,
        0.8 * d.depth,
      ),
      AutoMovieEngineVector3.create(0, 0.12 * d.height, -0.1 * d.depth),
      indigo,
    );
    builder.box(
      "throatFlap",
      AutoMovieEngineVector3.create(
        0.4 * d.width,
        0.3 * d.height,
        KENDO_ARMOUR_PAD,
      ),
      AutoMovieEngineVector3.create(0, 0.15 * d.height, 0.4 * d.depth),
      indigo,
    );
    builder.affordance({
      id: "wear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, d.height - KENDO_ARMOUR_PAD, 0),
        AutoMovieEngineVector3.create(0, -1, 0),
      ),
      extent: null,
    });
    builder.affordance({
      id: "men",
      kind: "surface",
      direction: "normal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, d.height, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
    });
    builder.affordance({
      id: "tsuki",
      kind: "surface",
      direction: "normal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          0,
          0.15 * d.height,
          0.4 * d.depth + KENDO_ARMOUR_PAD / 2,
        ),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
    });
  } else if (kind === "do") {
    // The breastplate stands its depth before the solar plexus; its sides
    // are struck where they turn back toward the flanks.
    builder.box(
      "plate",
      AutoMovieEngineVector3.create(d.width, d.height, KENDO_ARMOUR_PAD),
      AutoMovieEngineVector3.create(0, 0, d.depth - KENDO_ARMOUR_PAD / 2),
      lacquer,
    );
    builder.affordance({
      id: "wear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
      ),
      extent: null,
    });
    for (const [id, sign] of [
      ["hidariDo", 1],
      ["migiDo", -1],
    ] as const)
      builder.affordance({
        id,
        kind: "surface",
        direction: "normal",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(
            sign * 0.4 * d.width,
            -0.2 * d.height,
            d.depth,
          ),
          AutoMovieEngineVector3.create(sign, 0, 1),
        ),
        extent: null,
      });
  } else if (kind === "kote") {
    // The mitten over the fingers and the cuff along the forearm, the
    // fingers toward +Y and the back of the hand toward -Z.
    builder.box(
      "mitten",
      AutoMovieEngineVector3.create(d.width, 0.45 * d.height, d.depth),
      AutoMovieEngineVector3.create(0, 0.775 * d.height, 0),
      indigo,
    );
    builder.rod(
      "cuff",
      d.depth / 2,
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0.55 * d.height, 0),
      {
        color: "#6d4b2f",
      },
    );
    builder.affordance({
      id: "wear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          0,
          0.7 * d.height,
          -d.depth / 2 + KENDO_ARMOUR_PAD,
        ),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
    });
    builder.affordance({
      id: "kote",
      kind: "surface",
      direction: "normal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0.3 * d.height, -d.depth / 2),
        AutoMovieEngineVector3.create(0, 0, -1),
      ),
      extent: null,
    });
  } else {
    // The belt across the lower abdomen and three front flaps below it.
    builder.box(
      "belt",
      AutoMovieEngineVector3.create(d.width, 0.2 * d.height, d.depth),
      AutoMovieEngineVector3.create(0, 0, d.depth / 2),
      indigo,
    );
    for (const [id, x] of [
      ["leftFlap", 1],
      ["middleFlap", 0],
      ["rightFlap", -1],
    ] as const)
      builder.box(
        id,
        AutoMovieEngineVector3.create(
          0.3 * d.width,
          d.height,
          KENDO_ARMOUR_PAD,
        ),
        AutoMovieEngineVector3.create(
          (x * d.width) / 3,
          -d.height / 2,
          d.depth + KENDO_ARMOUR_PAD / 2,
        ),
        indigo,
      );
    builder.affordance({
      id: "wear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
      ),
      extent: null,
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
