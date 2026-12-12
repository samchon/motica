import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeShield } from "../../weapons/AutoMovieArchetypeShield";
import type { IShieldModel } from "./IShieldModel";
import { SHIELD_BANDS } from "./SHIELD_BANDS";
import { SHIELD_BOARD } from "./SHIELD_BOARD";
import { SHIELD_BOSS } from "./SHIELD_BOSS";
import { SHIELD_GRIP } from "./SHIELD_GRIP";
import { SHIELD_MODELS } from "./SHIELD_MODELS";
import { SHIELD_UNITS } from "./SHIELD_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A buckler, round shield or strapped digital stage shield. */
export function createShieldArchetype(
  params: AutoMovieArchetypeShield.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShield.Affordance,
  AutoMovieArchetypeShield.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeShield.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeShield.Dimension>(
      "shield",
      SHIELD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeShield.Kind = params.kind;
  // A buckler is one of the two Wallace Collection bucklers whole; a round shield has no read model, its bands.
  if (!Object.hasOwn(SHIELD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, SHIELD_BANDS);
  const model: IShieldModel = draw.model<AutoMovieArchetypeShield.Model>(
    "model",
    params.model,
    SHIELD_MODELS[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeShield.Dimension, number>> = {
    ...draw.dimensions(
      SHIELD_BANDS[kind],
      SHIELD_BANDS,
    ),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeShield.Affordance,
    AutoMovieArchetypeShield.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name:
      kind === "buckler"
        ? "buckler"
        : kind === "round"
          ? "round shield"
          : "strapped stage shield",
    material: kind === "strapped" ? "foam" : "composite",
    acoustic: kind === "strapped" ? "soft" : "wood",
    draw,
  });
  const radius: number = d.diameter! / 2;
  const half: number = SHIELD_BOARD[kind] / 2;
  const bar: number = SHIELD_GRIP / 2;
  const strapped: boolean = kind === "strapped";
  builder.rod(
    "board",
    radius,
    AutoMovieEngineVector3.create(0, 0, -half),
    AutoMovieEngineVector3.create(0, 0, half),
    {
      color: kind === "buckler" ? "#8a8d91" : "#a9825a",
    },
  );
  builder.ball("boss", SHIELD_BOSS, AutoMovieEngineVector3.create(0, 0, half), {
    color: "#6c7076",
  });
  const grip: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    strapped ? radius * 0.45 : 0,
    0,
    -half - bar,
  );
  const along: IAutoMovieVector3 = strapped
    ? AutoMovieEngineVector3.create(0, 1, 0)
    : AutoMovieEngineVector3.create(1, 0, 0);
  const halfGrip: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    along,
    SHIELD_BOSS,
  );
  builder.rod(
    "grip",
    bar,
    AutoMovieEngineVector3.subtract(grip, halfGrip),
    AutoMovieEngineVector3.add(grip, halfGrip),
    {
      color: "#4a3324",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      grip,
      AutoMovieEngineVector3.create(0, 0, -1),
      along,
    ),
    extent: null,
    grip: "power",
    aperture: SHIELD_GRIP,
    length: 2 * SHIELD_BOSS,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, half),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.diameter!,
    depth: d.diameter!,
  });
  builder.affordance({
    id: "boss",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, half + SHIELD_BOSS),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "rim",
    kind: "ledge",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, radius, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  if (strapped) {
    const strapX: number = -radius * 0.38;
    const strapHalf: number = radius * 0.19;
    const strapBack: number = -half - 3 * bar;
    const low: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      strapX,
      -strapHalf,
      strapBack,
    );
    const high: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      strapX,
      strapHalf,
      strapBack,
    );
    builder.rod("forearm-strap", bar, low, high, { color: "#645579" });
    builder.rod(
      "strap-low",
      bar,
      AutoMovieEngineVector3.create(strapX, -strapHalf, -half),
      low,
      {
        color: "#645579",
      },
    );
    builder.rod(
      "strap-high",
      bar,
      AutoMovieEngineVector3.create(strapX, strapHalf, -half),
      high,
      {
        color: "#645579",
      },
    );
    builder.affordance({
      id: "forearm",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(strapX, 0, strapBack + bar),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });

    // Keep the lateral frames available as visual stage marks.
    for (const [id, sign] of [
      ["rim-negative-x", -1],
      ["rim-positive-x", 1],
    ] as const)
      builder.affordance({
        id,
        kind: "ledge",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(sign * radius, 0, 0),
          AutoMovieEngineVector3.create(sign, 0, 0),
          AutoMovieEngineVector3.create(0, 1, 0),
        ),
        extent: null,
      });
  }

  // Use the backmost depth of the loop, grip or boss to clear the wearer's back.
  const rear: number = Math.min(
    -half - (strapped ? 4 * bar : SHIELD_GRIP),
    half - SHIELD_BOSS,
  );
  builder.affordance({
    id: "slung",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, rear),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
