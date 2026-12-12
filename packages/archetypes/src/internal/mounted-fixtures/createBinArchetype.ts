import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBin } from "../../architecture/AutoMovieArchetypeBin";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BIN_MODELS } from "../street-fixtures/BIN_MODELS";
import { BIN_ESTIMATES as ESTIMATES } from "./BIN_ESTIMATES";
import { BIN_UNITS } from "./BIN_UNITS";
import type { IBinModel } from "./IBinModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A waste container standing on the ground: a two-wheeled bin or a front-load
 * dumpster.
 */
export function createBinArchetype(
  params: AutoMovieArchetypeBin.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBin.Affordance,
  AutoMovieArchetypeBin.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBin.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBin.Dimension>(
      "bin",
      BIN_UNITS,
      seed,
      {},
      errors,
    );
  const kind: AutoMovieArchetypeBin.Kind = params.kind;
  if (!Object.hasOwn(BIN_MODELS, kind))
    return refuseArchetypeVariant("bin", "kind", kind, BIN_MODELS);
  const model: IBinModel = draw.model<AutoMovieArchetypeBin.Model>(
    "model",
    params.model,
    BIN_MODELS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const read: Readonly<
    Partial<Record<AutoMovieArchetypeBin.Dimension, number>>
  > = model.figures;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBin.Affordance,
    AutoMovieArchetypeBin.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: kind === "wheelieBin" ? "plastic" : "steel",
    id: params.id,
    name: `${kind === "wheelieBin" ? "wheelie bin" : "dumpster"} ${model.name}`,
    draw,
  });
  const width: number = read.width!;
  const depth: number = read.depth!;
  const height: number = read.height!;
  const top: number = read.top!;
  const front: number = depth / 2;
  const back: number = -depth / 2;
  let hinge: number;
  if (kind === "wheelieBin") {
    const wheel: number = read.wheel! / 2;
    hinge = top;
    builder.box(
      "body",
      AutoMovieEngineVector3.create(width, height, depth),
      AutoMovieEngineVector3.create(0, height / 2, 0),
      {
        color: "#2f6b3a",
      },
    );
    builder.box(
      "lid",
      AutoMovieEngineVector3.create(width, top - height, depth),
      AutoMovieEngineVector3.create(0, (top + height) / 2, 0),
      { color: "#2f6b3a" },
    );
    for (const [id, sign] of [
      ["wheel-left", 1],
      ["wheel-right", -1],
    ] as const)
      builder.rod(
        id,
        wheel,
        AutoMovieEngineVector3.create((sign * width) / 2, wheel, back),
        AutoMovieEngineVector3.create(
          sign * (width / 2 - ESTIMATES.bar),
          wheel,
          back,
        ),
        { color: "#1d1d1d" },
      );
    const behind: number = front - read.reach!;
    const span: number = read.handle!;
    builder.rod(
      "handle",
      ESTIMATES.bar / 2,
      AutoMovieEngineVector3.create(-span / 2, height, behind),
      AutoMovieEngineVector3.create(span / 2, height, behind),
      { color: "#2f6b3a" },
    );
    builder.affordance({
      id: "handle",
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height, behind),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      length: span,
    });
  } else {
    const base: number = read.reach!;
    const mean: number = (height + top) / 2;
    const body: number = mean - ESTIMATES.lid;
    hinge = mean;
    builder.box(
      "body",
      AutoMovieEngineVector3.create(width, body, base),
      AutoMovieEngineVector3.create(0, body / 2, back + base / 2),
      {
        color: "#2c4f7c",
        surface: "steel",
      },
    );
    builder.box(
      "hopper",
      AutoMovieEngineVector3.create(width, body / 2, depth - base),
      AutoMovieEngineVector3.create(
        0,
        (3 * body) / 4,
        back + base + (depth - base) / 2,
      ),
      { color: "#2c4f7c", surface: "steel" },
    );
    builder.box(
      "lid",
      AutoMovieEngineVector3.create(width, ESTIMATES.lid, depth),
      AutoMovieEngineVector3.create(0, mean - ESTIMATES.lid / 2, 0),
      {
        color: "#1d1d1d",
      },
    );
  }
  builder.affordance({
    id: "lid",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, hinge, back),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
    ),
    extent: null,
    parts: ["lid"],
  });
  builder.affordance({
    id: "front",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height / 2, front),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: height,
  });
  return {
    success: true,
    value: builder.build(
      read.mass!,
      kind === "dumpster" ? { rests: "steel" } : {},
    ),
  };
}
