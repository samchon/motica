import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeBag } from "../../props/AutoMovieArchetypeBag";
import { BAG_BANDS } from "../handheld-accessories/BAG_BANDS";
import { BAG_HANDLE } from "./BAG_HANDLE";
import { BAG_LOADS } from "./BAG_LOADS";
import { BAG_MODELS } from "./BAG_MODELS";
import { BAG_PULLS } from "./BAG_PULLS";
import { BAG_UNITS } from "./BAG_UNITS";
import { BAG_WALL } from "./BAG_WALL";
import type { IBagModel } from "./IBagModel";
import type { IBagPull } from "./IBagPull";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A carried bag: a tote open at the top with handles and a shoulder strap, its
 * hollow reached through its `opening` and its floor the `inside` surface, a
 * backpack, a cabin suitcase with a telescopic handle, a briefcase, a toolbox,
 * a handbag or a duffel.
 */
export function createBagArchetype(
  params: AutoMovieArchetypeBag.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBag.Affordance,
  AutoMovieArchetypeBag.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBag.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBag.Dimension>(
      "bag",
      BAG_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBag.Kind = params.kind;
  if (!Object.hasOwn(BAG_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BAG_BANDS);
  const load: number = params.load ?? 0;
  if (!Number.isFinite(load) || load < 0 || load > BAG_LOADS[kind])
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "bag",
      axis: "load",
      value: load,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: BAG_LOADS[kind],
        unit: "kg",
      },
      reason: `a ${kind} carries up to ${BAG_LOADS[kind]} kg`,
      fix: "give a load the bag carries",
    }));
  const drawn: Partial<Record<AutoMovieArchetypeBag.Dimension, number>> =
    draw.dimensions(BAG_BANDS[kind], BAG_BANDS);
  // A suitcase is one of the two cabin limits read whole, its pull handle one of the two heights the study tested.
  const model: IBagModel = draw.model<AutoMovieArchetypeBag.Model>(
    "model",
    params.model,
    BAG_MODELS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const pull: IBagPull = draw.model<AutoMovieArchetypeBag.Pull>(
    "pull",
    params.pull,
    BAG_PULLS[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeBag.Dimension, number>> = {
    ...drawn,
    ...model.figures,
    ...pull.figures,
  };
  const width: number = d.width!;
  const height: number = d.height!;
  const depth: number = d.depth!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBag.Affordance,
    AutoMovieArchetypeBag.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic:
      kind === "toolbox" ? "metal" : kind === "suitcase" ? "plastic" : "soft",
    id: params.id,
    name: kind,
    draw,
  });
  const color: string =
    kind === "suitcase" || kind === "briefcase"
      ? "#3d4a5c"
      : kind === "toolbox"
        ? "#c8a020"
        : "#b08d57";
  if (kind === "tote") {
    builder.box(
      "body",
      AutoMovieEngineVector3.create(width, BAG_WALL, depth),
      AutoMovieEngineVector3.create(0, BAG_WALL / 2, 0),
      { color },
    );
    for (const [id, z] of [
      ["wall-front", depth / 2 - BAG_WALL / 2],
      ["wall-back", -depth / 2 + BAG_WALL / 2],
    ] as const)
      builder.box(
        id,
        AutoMovieEngineVector3.create(
          width,
          height - BAG_WALL,
          BAG_WALL,
        ),
        AutoMovieEngineVector3.create(0, (height + BAG_WALL) / 2, z),
        { color },
      );
    for (const [id, x] of [
      ["wall-left", width / 2 - BAG_WALL / 2],
      ["wall-right", -width / 2 + BAG_WALL / 2],
    ] as const)
      builder.box(
        id,
        AutoMovieEngineVector3.create(
          BAG_WALL,
          height - BAG_WALL,
          depth - 2 * BAG_WALL,
        ),
        AutoMovieEngineVector3.create(x, (height + BAG_WALL) / 2, 0),
        { color },
      );
    builder.affordance({
      id: "opening",
      kind: "aperture",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height, 0),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width: width - 2 * BAG_WALL,
      height: depth - 2 * BAG_WALL,
    });
    builder.affordance({
      id: "inside",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, BAG_WALL, 0),
      ),
      extent: null,
      width: width - 2 * BAG_WALL,
      depth: depth - 2 * BAG_WALL,
    });
  } else
    builder.box(
      "body",
      AutoMovieEngineVector3.create(width, height, depth),
      AutoMovieEngineVector3.create(0, height / 2, 0),
      { color },
    );
  const bar: number = d.handleDiameter! / 2;
  const lift: number = BAG_HANDLE.clearance + bar;

  /**
   * A carrying bar along +X at a height, gripped from above, on a riser at each
   * end down to the body's top.
   */
  function carry(id: "handle" | "strap", y: number, span: number): void {
    builder.rod(
      id,
      bar,
      AutoMovieEngineVector3.create(-span / 2, y, 0),
      AutoMovieEngineVector3.create(span / 2, y, 0),
      { color: "#5a4630" },
    );
    for (const [side, sign] of [
      ["left", 1],
      ["right", -1],
    ] as const)
      builder.rod(
        `${id}-riser-${side}`,
        bar / 2,
        AutoMovieEngineVector3.create((sign * span) / 2, height, 0),
        AutoMovieEngineVector3.create((sign * span) / 2, y, 0),
        { color: "#5a4630" },
      );
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, y, 0),
      ),
      extent: null,
      grip: id === "strap" ? "hook" : "power",
      aperture: 2 * bar,
      length: span,
    });
  }

  if (kind === "tote") {
    carry("handle", height + d.handleDrop!, width * 0.4);
    carry("strap", height + d.strapDrop!, width * 0.3);
  } else if (kind === "backpack") {
    carry("handle", height + 0.03, 0.08);
    // The wearer faces -Z with the bag on the back, so the wearer's left is -X.
    for (const [side, sign] of [
      ["left", -1],
      ["right", 1],
    ] as const) {
      const x: number = sign * width * 0.25;
      const z: number = -depth / 2 - bar;
      builder.rod(
        `strap-${side}`,
        bar,
        AutoMovieEngineVector3.create(x, height * 0.15, z),
        AutoMovieEngineVector3.create(x, height * 0.95, z),
        { color: "#5a4630" },
      );
      builder.affordance({
        id: `${side}Strap`,
        kind: "handle",
        symmetry: "none",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(x, height * 0.55, z),
          AutoMovieEngineVector3.create(0, 0, -1),
          AutoMovieEngineVector3.create(0, 1, 0),
        ),
        extent: null,
        grip: "hook",
        aperture: 2 * bar,
        length: height * 0.8,
      });
    }
  } else if (
    kind === "briefcase" ||
    kind === "toolbox" ||
    kind === "duffel"
  ) {
    carry("handle", height + lift, BAG_HANDLE.length);
  } else if (kind === "handbag") {
    // The handle's top stands the read drop above the bag's top.
    carry("handle", height + d.handleDrop! - bar, BAG_HANDLE.length);
  } else {
    // A suitcase: a carry handle on top, and a pull bar on two posts that slide up out of the back.
    carry("handle", height + lift, BAG_HANDLE.length);
    const z: number = -depth / 2 + 0.03;
    const travel: number = d.pullHeight! - (height + 0.02);
    builder.rod(
      "pull",
      bar,
      AutoMovieEngineVector3.create(-width * 0.2, height + 0.02, z),
      AutoMovieEngineVector3.create(width * 0.2, height + 0.02, z),
      { color: "#22262b" },
    );
    for (const [side, sign] of [
      ["left", 1],
      ["right", -1],
    ] as const)
      builder.rod(
        `pull-post-${side}`,
        0.008,
        AutoMovieEngineVector3.create(
          sign * width * 0.2,
          height + 0.02 - travel,
          z,
        ),
        AutoMovieEngineVector3.create(sign * width * 0.2, height + 0.02, z),
        { color: "#8a8d91" },
      );
    builder.affordance({
      id: "telescope",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height + 0.02, z),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      travel,
      parts: ["pull", "pull-post-left", "pull-post-right"],
    });
    builder.affordance({
      id: "pull",
      kind: "bar",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, height + 0.02, z),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * bar,
      length: width * 0.4,
      rides: "telescope",
    });
  }
  return { success: true, value: builder.build(d.mass! + load) };
}
