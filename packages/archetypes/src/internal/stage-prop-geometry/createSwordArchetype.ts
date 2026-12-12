import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeSword } from "../../weapons/AutoMovieArchetypeSword";
import { SWORD_BANDS } from "../blade-geometry/SWORD_BANDS";
import { SWORD_MODELS } from "../blade-geometry/SWORD_MODELS";
import { CREATE_SWORD_SHAPES_NAMES } from "./CREATE_SWORD_SHAPES_NAMES";
import { CREATE_SWORD_SHAPES_SHAPES } from "./CREATE_SWORD_SHAPES_SHAPES";
import type { ISwordModel } from "./ISwordModel";
import { SWORD_GRIP } from "./SWORD_GRIP";
import { SWORD_GUARD } from "./SWORD_GUARD";
import { SWORD_SEGMENTS } from "./SWORD_SEGMENTS";
import { SWORD_TAPER } from "./SWORD_TAPER";
import { SWORD_THICKNESS } from "./SWORD_THICKNESS";
import { SWORD_UNITS } from "./SWORD_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A blade held by its hilt: a longsword, an arming sword, a sabre, a katana, a
 * rapier, a dagger or a knife.
 */
export function createSwordArchetype(
  params: AutoMovieArchetypeSword.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSword.Affordance,
  AutoMovieArchetypeSword.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSword.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSword.Dimension>(
      "sword",
      SWORD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeSword.Kind = params.kind;
  // A longsword or an arming sword is one of its maker's swords whole, a sabre one of its pattern's two weights; the rest are drawn in their bands.
  if (!Object.hasOwn(SWORD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, SWORD_BANDS);
  const model: ISwordModel = draw.model<AutoMovieArchetypeSword.Model>(
    "model",
    params.model,
    SWORD_MODELS[kind],
  );
  const drawn: Partial<Record<AutoMovieArchetypeSword.Dimension, number>> = {
    ...draw.dimensions(SWORD_BANDS[kind], SWORD_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Record<AutoMovieArchetypeSword.Dimension, number> = {
    bladeLength: drawn.bladeLength!,
    bladeWidth: drawn.bladeWidth!,
    hiltLength: drawn.hiltLength!,
    balance: drawn.balance!,
    mass: drawn.mass!,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSword.Affordance,
    AutoMovieArchetypeSword.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: CREATE_SWORD_SHAPES_NAMES[kind],
    draw,
  });
  const shape: AutoMovieArchetypeSword.IShape = CREATE_SWORD_SHAPES_SHAPES[kind];

  // The blade's centre line: straight, or a parabola swept back toward -Z whose chord is the blade length.
  const rise: number = Math.sqrt(
    d.bladeLength * d.bladeLength - shape.curve * shape.curve,
  );
  function along(s: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.create(0, rise * s, -shape.curve * s * s);
  }
  function taper(s: number): number {
    return 1 - (1 - SWORD_TAPER) * s;
  }
  const weights: number[] = [];
  const centres: IAutoMovieVector3[] = [];
  for (let k: number = 0; k < SWORD_SEGMENTS; k++) {
    const from: IAutoMovieVector3 = along(k / SWORD_SEGMENTS);
    const to: IAutoMovieVector3 = along((k + 1) / SWORD_SEGMENTS);
    const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(to, from);
    const middle: number = taper((k + 0.5) / SWORD_SEGMENTS);
    weights.push(AutoMovieEngineVector3.length(span) * middle * middle);
    centres.push(
      AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(from, to), 0.5),
    );
  }

  // The hilt under the guard: guard, grip, pommel.
  const grip: number = d.hiltLength - SWORD_GUARD - 2 * shape.pommel;
  const hilt: readonly IAutoMovieVector3[] = [
    AutoMovieEngineVector3.create(0, -SWORD_GUARD / 2, 0),
    AutoMovieEngineVector3.create(0, -SWORD_GUARD - grip / 2, 0),
    AutoMovieEngineVector3.create(0, -d.hiltLength + shape.pommel, 0),
  ];

  // The hilt's share of the mass is the one that balances the blade at the cited point above the guard.
  const total: number = weights.reduce((a: number, b: number): number => a + b);
  const blade: number =
    centres.reduce(
      (sum: number, c: IAutoMovieVector3, k: number): number =>
        sum + c.y * weights[k]!,
      0,
    ) / total;
  const low: number =
    hilt[0]!.y * shape.hilt[0] +
    hilt[1]!.y * shape.hilt[1] +
    hilt[2]!.y * shape.hilt[2];
  const heavy: number = (blade - d.balance) / (blade - low);

  for (let k: number = 0; k < SWORD_SEGMENTS; k++) {
    const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      along((k + 1) / SWORD_SEGMENTS),
      along(k / SWORD_SEGMENTS),
    );
    const middle: number = taper((k + 0.5) / SWORD_SEGMENTS);
    builder.box(
      `blade-${k + 1}`,
      AutoMovieEngineVector3.create(
        SWORD_THICKNESS * middle,
        AutoMovieEngineVector3.length(span),
        d.bladeWidth * middle,
      ),
      centres[k]!,
      {
        color: "#c9ccd1",
        share: ((1 - heavy) * weights[k]!) / total,
        rotation: AutoMovieEngineMath.rotationBetween(
          { x: 0, y: 1, z: 0 },
          span,
        ),
      },
    );
  }
  if (shape.disc)
    builder.rod(
      "guard",
      shape.guard / 2,
      AutoMovieEngineVector3.create(0, -SWORD_GUARD, 0),
      AutoMovieEngineVector3.create(0, 0, 0),
      { color: "#3a3a3a", share: heavy * shape.hilt[0] },
    );
  else
    builder.box(
      "guard",
      AutoMovieEngineVector3.create(
        kind === "rapier" ? shape.guard / 2 : 0.012,
        SWORD_GUARD,
        shape.guard,
      ),
      hilt[0]!,
      { color: "#8a8d91", share: heavy * shape.hilt[0] },
    );
  builder.rod(
    "grip",
    SWORD_GRIP / 2,
    AutoMovieEngineVector3.create(0, -SWORD_GUARD - grip, 0),
    AutoMovieEngineVector3.create(0, -SWORD_GUARD, 0),
    { color: "#4a3324", share: heavy * shape.hilt[1] },
  );
  builder.ball("pommel", shape.pommel, hilt[2]!, {
    color: "#8a8d91",
    share: heavy * shape.hilt[2],
  });

  // The hand or hands on the grip, taken from the back with the blade leaving the thumb's side; reversed, it leaves the little finger's.
  for (const [id, sign] of [
    ["grip", 1],
    ["reverseGrip", -1],
  ] as const) {
    if (id === "reverseGrip" && !shape.reverse) continue;
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        hilt[1]!,
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, sign, 0),
      ),
      extent: null,
      grip: shape.hands === 2 ? "two-hand" : "power",
      aperture: SWORD_GRIP,
      length: grip,
    });
  }

  // The edges at the middle of the blade, each facing the way it cuts; the flat that takes a parry; the point.
  const middle: IAutoMovieVector3 = along(0.5);
  const half: number = (d.bladeWidth * taper(0.5)) / 2;
  const chord: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    along(1),
    along(0),
  );
  for (const [id, sign] of [
    ["edge", 1],
    ["falseEdge", -1],
  ] as const) {
    if (id === "falseEdge" && !shape.double) continue;
    builder.affordance({
      id,
      kind: "ledge",
      direction: "normal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, middle.y, middle.z + sign * half),
        AutoMovieEngineVector3.create(0, 0, sign),
        chord,
      ),
      extent: null,
      length: d.bladeLength,
    });
  }
  builder.affordance({
    id: "flat",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        (SWORD_THICKNESS * taper(0.5)) / 2,
        middle.y,
        middle.z,
      ),
      AutoMovieEngineVector3.create(1, 0, 0),
      chord,
    ),
    extent: null,
    width: d.bladeLength,
    depth: 2 * half,
  });
  builder.affordance({
    id: "point",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      along(1),
      chord,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
