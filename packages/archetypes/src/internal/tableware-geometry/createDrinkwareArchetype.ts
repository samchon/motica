import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeDrinkware } from "../../props/AutoMovieArchetypeDrinkware";
import { DRINKWARE_BANDS } from "./DRINKWARE_BANDS";
import { DRINKWARE_BREAKING } from "./DRINKWARE_BREAKING";
import { DRINKWARE_CAPACITY } from "./DRINKWARE_CAPACITY";
import { DRINKWARE_COLORS } from "./DRINKWARE_COLORS";
import { DRINKWARE_MODELS } from "./DRINKWARE_MODELS";
import { DRINKWARE_NAMES } from "./DRINKWARE_NAMES";
import { DRINKWARE_UNITS } from "./DRINKWARE_UNITS";
import type { IDrinkwareModel } from "./IDrinkwareModel";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Creates a drinking vessel with its contacts on the generated geometry. */
export function createDrinkwareArchetype(
  params: AutoMovieArchetypeDrinkware.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDrinkware.Affordance,
  AutoMovieArchetypeDrinkware.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDrinkware.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDrinkware.Dimension>(
      "drinkware",
      DRINKWARE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeDrinkware.Kind = params.kind;
  const fill: number = params.fill ?? 0;
  if (!Number.isFinite(fill) || fill < 0 || fill > 1)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "drinkware",
      axis: "fill",
      value: fill,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: `a vessel is from empty to full, not ${fill}`,
      fix: "give a fill from 0 to 1",
    }));
  if (!Object.hasOwn(DRINKWARE_BANDS, kind)) {
    const variant = refuseArchetypeVariant(draw.archetype, "kind", kind, DRINKWARE_BANDS);
    return { ...variant, errors: [...variant.errors, ...refusedArchetypeConstruction(errors).errors] };
  }
  const drawn: Partial<
    Record<AutoMovieArchetypeDrinkware.Dimension, number>
  > = draw.dimensions(DRINKWARE_BANDS[kind], DRINKWARE_BANDS);
  // A beer bottle is one of the longnecks read, whole.
  const model: IDrinkwareModel =
    draw.model<AutoMovieArchetypeDrinkware.Model>(
      "model",
      params.model,
      DRINKWARE_MODELS[kind],
    );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Partial<Record<AutoMovieArchetypeDrinkware.Dimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  const height: number = d.height!;
  const radius: number = d.diameter! / 2;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDrinkware.Affordance,
    AutoMovieArchetypeDrinkware.Dimension
  > = new AutoMovieArchetypeBuilder({
    material:
      fill > 0
        ? "composite"
        : kind === "mug" || kind === "cup"
          ? "ceramic"
          : kind === "waterBottle"
            ? "plastic"
            : "glass",
    acoustic:
      kind === "mug" || kind === "cup"
        ? "stone"
        : kind === "waterBottle"
          ? "plastic"
          : "glass",
    id: params.id,
    name: DRINKWARE_NAMES[kind],
    draw,
  });
  const bottle: boolean =
    kind === "beerBottle" || kind === "waterBottle" || kind === "wineBottle";
  const color: string = DRINKWARE_COLORS[kind];

  // Where the body starts and ends: above a wine glass's stem, below a bottle's neck.
  const stem: number = d.stemLength ?? 0;
  const neck: number = bottle ? height * 0.3 : 0;
  const top: number = height - neck;
  builder.rod(
    "body",
    radius,
    AutoMovieEngineVector3.create(0, stem, 0),
    AutoMovieEngineVector3.create(0, top, 0),
    { color },
  );
  builder.affordance({
    id: "body",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, (stem + top) / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * radius,
    length: top - stem,
  });

  if (kind === "mug" || kind === "cup") {
    // The handle: an upright bar the fingers hook, held off the body by two stubs whose inner faces bound the loop.
    const bar: number = d.handleDiameter! / 2;
    const reach: number = radius + d.handleOpening! + bar;
    // Centred on the body's half height, unless the loop and its stubs are taller than half the body allows: then the lower stub rests at the base.
    const low: number = Math.max(height / 2 - d.handleLoop! / 2 - bar, bar);
    const high: number = low + d.handleLoop! + 2 * bar;
    builder.rod(
      "handle",
      bar,
      AutoMovieEngineVector3.create(reach, low, 0),
      AutoMovieEngineVector3.create(reach, high, 0),
      { color, round: true },
    );
    builder.rod(
      "handle-low",
      bar,
      AutoMovieEngineVector3.create(radius, low, 0),
      AutoMovieEngineVector3.create(reach, low, 0),
      { color },
    );
    builder.rod(
      "handle-high",
      bar,
      AutoMovieEngineVector3.create(radius, high, 0),
      AutoMovieEngineVector3.create(reach, high, 0),
      { color },
    );
    builder.affordance({
      id: "handle",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(reach, (low + high) / 2, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "hook",
      aperture: 2 * bar,
      length: d.handleLoop!,
    });
  }

  if (kind === "wineGlass") {
    const thin: number = d.stemDiameter! / 2;
    builder.rod(
      "foot",
      d.baseDiameter! / 2,
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0.004, 0),
      { color },
    );
    builder.rod(
      "stem",
      thin,
      AutoMovieEngineVector3.create(0, 0.004, 0),
      AutoMovieEngineVector3.create(0, stem, 0),
      { color },
    );
    builder.affordance({
      id: "stem",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, (0.004 + stem) / 2, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "precision",
      aperture: 2 * thin,
      length: stem - 0.004,
    });
  }

  // The rim the mouth meets: of the body, or of a bottle's neck.
  const rim: number = bottle ? d.neckDiameter! / 2 : radius;
  if (bottle) {
    builder.rod(
      "neck",
      rim,
      AutoMovieEngineVector3.create(0, top, 0),
      AutoMovieEngineVector3.create(0, height, 0),
      { color },
    );
    builder.affordance({
      id: "neck",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, top + neck / 2, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * rim,
      length: neck,
    });
    builder.affordance({
      id: "mouth",
      kind: "socket",
      direction: "along",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, height, 0),
      ),
      extent: null,
    });
  }
  builder.affordance({
    id: "lip",
    kind: "ledge",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, rim),
    ),
    extent: null,
  });
  // A beer bottle breaks at the energies a drop tower measured on half-litre beer bottles: its body leaves as shards and its neck stays in the hand.
  const breaking: number | undefined =
    kind === "beerBottle" ? DRINKWARE_BREAKING[fill] : undefined;
  if (breaking !== undefined)
    builder.fracture([
      { id: "shards", parts: ["body"], affordances: ["body"] },
    ]);
  return {
    success: true,
    value: builder.build(
      d.mass! + fill * DRINKWARE_CAPACITY[kind],
      breaking === undefined ? undefined : { outcome: { fracture: breaking } },
    ),
  };
}
