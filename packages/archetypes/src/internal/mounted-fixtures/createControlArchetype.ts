import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeControl } from "../../architecture/AutoMovieArchetypeControl";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { CONTROL_BANDS } from "./CONTROL_BANDS";
import { CONTROL_LEVERS } from "./CONTROL_LEVERS";
import { CONTROL_RISE as RISE } from "./CONTROL_RISE";
import { CONTROL_SELECTOR } from "./CONTROL_SELECTOR";
import { CONTROL_UNITS } from "./CONTROL_UNITS";
import type { IControlModel } from "./IControlModel";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A hand control on a panel: a ball lever or a selector dial. */
export function createControlArchetype(
  params: AutoMovieArchetypeControl.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeControl.Affordance,
  AutoMovieArchetypeControl.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeControl.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeControl.Dimension>(
      "control",
      CONTROL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeControl.Kind = params.kind;
  const d: Record<"height", number> = draw.dimensions(CONTROL_BANDS);
  if (kind !== "lever" && kind !== "dial")
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "control",
      axis: "kind",
      value: kind,
      feasible: { kind: "alternatives", values: ["lever", "dial"] },
      reason: "the control has no profile with this kind",
      fix: "choose a lever or a dial",
    }));
  const model: IControlModel | undefined = kind === "lever"
    ? draw.model<AutoMovieArchetypeControl.Lever>("lever", params.lever, CONTROL_LEVERS)
    : undefined;
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeControl.Affordance,
    AutoMovieArchetypeControl.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: kind === "lever" ? "ball lever" : "selector dial",
    draw,
  });
  const y: number = d.height;
  const black: string = "#1d1d1d";
  if (kind === "dial") {
    const head: number = CONTROL_SELECTOR.head;
    const proud: number = CONTROL_SELECTOR.proud;
    builder.rod(
      "head",
      head / 2,
      AutoMovieEngineVector3.create(0, y, 0),
      AutoMovieEngineVector3.create(0, y, proud),
      {
        color: black,
      },
    );
    builder.affordance({
      id: "dial",
      kind: "knob",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, y, proud),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "precision",
      travel: CONTROL_SELECTOR.turn,
      reverse: CONTROL_SELECTOR.turn,
      parts: ["head"],
    });
    return { success: true, value: builder.build(CONTROL_SELECTOR.mass) };
  }
  const figures = model!.figures;
  const lever: Readonly<
    Record<AutoMovieArchetypeControl.LeverDimension, number>
  > = {
    length: figures.length!,
    knob: figures.knob!,
    arm: figures.arm!,
    hub: figures.hub!,
    bore: figures.bore!,
    mass: figures.mass!,
  };
  const rise: number = RISE * AutoMovieArchetypeUnits.DEGREE;
  const hub: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, y, lever.bore / 2);
  const knob: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(
      0,
      y + lever.length * Math.cos(rise),
      lever.bore / 2 + lever.length * Math.sin(rise),
    );
  const steel: string = "#2b2b2e";
  builder.rod(
    "hub",
    lever.hub / 2,
    AutoMovieEngineVector3.create(0, y, 0),
    AutoMovieEngineVector3.create(0, y, lever.bore),
    {
      color: steel,
    },
  );
  builder.rod("arm", lever.arm / 2, hub, knob, { color: steel });
  builder.ball("ball", lever.knob / 2, knob, { color: black });
  builder.affordance({
    id: "shaft",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, y, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    parts: ["hub", "arm", "ball"],
  });
  builder.affordance({
    id: "knob",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      knob,
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: lever.knob,
    rides: "shaft",
  });
  return { success: true, value: builder.build(lever.mass) };
}
