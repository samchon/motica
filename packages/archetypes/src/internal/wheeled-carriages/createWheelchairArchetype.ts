import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeWheelchair } from "../../vehicles/AutoMovieArchetypeWheelchair";
import { UP } from "../world-axes/UP";
import type { IWheelchairModel } from "./IWheelchairModel";
import { WHEELCHAIR_RECIPE_MODELS } from "./WHEELCHAIR_RECIPE_MODELS";
import { WHEELCHAIR_RECIPE_PLATE } from "./WHEELCHAIR_RECIPE_PLATE";
import { WHEELCHAIR_RECIPE_RIM } from "./WHEELCHAIR_RECIPE_RIM";
import { WHEELCHAIR_RECIPE_SEAT_PLANE } from "./WHEELCHAIR_RECIPE_SEAT_PLANE";
import { WHEELCHAIR_RECIPE_UNITS } from "./WHEELCHAIR_RECIPE_UNITS";
import { rangesWheelchairRecipe } from "./rangesWheelchairRecipe";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A manual wheelchair: a self-propelled chair on large rear wheels with
 * handrims, or an attendant-propelled transport chair on small ones, each with
 * its seat, back, armrests, footplates and push handles.
 */
export function createWheelchairArchetype(
  params: AutoMovieArchetypeWheelchair.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWheelchair.Affordance,
  AutoMovieArchetypeWheelchair.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWheelchair.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWheelchair.Dimension>(
      "wheelchair",
      WHEELCHAIR_RECIPE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeWheelchair.Kind =
    params.kind ?? "selfPropelled";
  // One read model of the kind whole, then the ranges its own row states inside it.
  if (!Object.hasOwn(WHEELCHAIR_RECIPE_MODELS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, WHEELCHAIR_RECIPE_MODELS);
  const model: IWheelchairModel =
    draw.model<AutoMovieArchetypeWheelchair.Model>(
      "model",
      params.model,
      WHEELCHAIR_RECIPE_MODELS[kind],
    );
  const drawn: Partial<
    Record<AutoMovieArchetypeWheelchair.Dimension, number>
  > = {
    ...(model.name === undefined ? {} : draw.dimensions(rangesWheelchairRecipe(kind, model.name))),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  function need(name: AutoMovieArchetypeWheelchair.Dimension): number {
    const value: number | undefined = drawn[name];
    if (value === undefined)
      throw new Error(`wheelchair: no band or model figure gives ${name}`);
    return value;
  }
  const d: Record<AutoMovieArchetypeWheelchair.Dimension, number> = {
    seatWidth: need("seatWidth"),
    seatDepth: need("seatDepth"),
    seatHeight: need("seatHeight"),
    backHeight: need("backHeight"),
    backAngle: need("backAngle"),
    armHeight: need("armHeight"),
    footDrop: need("footDrop"),
    wheelDiameter: need("wheelDiameter"),
    casterDiameter: need("casterDiameter"),
    length: need("length"),
    width: need("width"),
    height: need("height"),
    mass: need("mass"),
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWheelchair.Affordance,
    AutoMovieArchetypeWheelchair.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: kind === "selfPropelled" ? "wheelchair" : "transport wheelchair",
    draw,
  });
  const frame: string = "#55595f";
  const cloth: string = "#2f3a48";
  const tyre: string = "#22262b";
  const half: number = d.seatWidth / 2;
  const wheel: number = d.wheelDiameter / 2;
  const caster: number = d.casterDiameter / 2;
  const tilt: number =
    WHEELCHAIR_RECIPE_SEAT_PLANE * AutoMovieArchetypeUnits.DEGREE;
  const recline: number = d.backAngle * AutoMovieArchetypeUnits.DEGREE;

  // The seat: its front edge at the seat height, the sling falling toward the back by the seat plane angle.
  const frontEdge: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.seatHeight,
    d.seatDepth,
  );
  const rearEdge: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.seatHeight - d.seatDepth * Math.tan(tilt),
    0,
  );
  builder.box(
    "seat",
    AutoMovieEngineVector3.create(
      d.seatWidth,
      0.03,
      d.seatDepth / Math.cos(tilt),
    ),
    AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(frontEdge, rearEdge),
      0.5,
    ),
    {
      color: cloth,
      rotation: AutoMovieArchetypeFrame.facing(
        rearEdge,
        AutoMovieEngineVector3.create(0, Math.cos(tilt), Math.sin(tilt)),
        AutoMovieEngineVector3.create(1, 0, 0),
      ).rotation,
    },
  );

  // The back, reclined from upright by the backrest angle, its top where the push handles leave it.
  const backTop: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    rearEdge,
    AutoMovieEngineVector3.create(
      0,
      d.backHeight * Math.cos(recline),
      -d.backHeight * Math.sin(recline),
    ),
  );
  builder.box(
    "back",
    AutoMovieEngineVector3.create(d.seatWidth, d.backHeight, 0.03),
    AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(rearEdge, backTop),
      0.5,
    ),
    {
      color: cloth,
      rotation: AutoMovieArchetypeFrame.facing(
        rearEdge,
        AutoMovieEngineVector3.create(
          0,
          Math.cos(recline),
          -Math.sin(recline),
        ),
        AutoMovieEngineVector3.create(1, 0, 0),
      ).rotation,
    },
  );
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(frontEdge),
    extent: null,
    depth: d.seatDepth,
    width: d.seatWidth,
    back: d.backHeight,
    // The sitter's feet rest on the two footplates.
    footrests: { left: "leftFootplate", right: "rightFootplate" },
  });

  // Each side: the frame's upright to the push handle, the armrest, the footplate, the rear wheel and its rim, the caster.
  const handle: number = d.height;
  const sides: readonly (readonly [1 | -1, "left" | "right"])[] = [
    [1, "left"],
    [-1, "right"],
  ];
  for (const [sign, side] of sides) {
    const x: number = sign * half;
    const upright: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      x,
      handle - 0.014,
      backTop.z,
    );
    builder.rod(
      `frame-${side}`,
      0.012,
      AutoMovieEngineVector3.create(x, caster * 2, rearEdge.z),
      upright,
      {
        color: frame,
      },
    );
    builder.rod(
      `handle-${side}`,
      0.014,
      upright,
      AutoMovieEngineVector3.add(
        upright,
        AutoMovieEngineVector3.create(0, 0, -0.12),
      ),
      { color: tyre },
    );
    builder.affordance({
      id: `${side}Handle`,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.add(
          upright,
          AutoMovieEngineVector3.create(0, 0.014, 0),
        ),
        UP,
        AutoMovieEngineVector3.create(sign, 0, 0),
      ),
      extent: null,
      grip: "power",
    });
    const arm: number = d.seatHeight + d.armHeight;
    builder.rod(
      `arm-${side}`,
      0.015,
      AutoMovieEngineVector3.create(x, arm, 0),
      AutoMovieEngineVector3.create(x, arm, d.seatDepth),
      {
        color: frame,
      },
    );
    builder.affordance({
      id: `${side}Arm`,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, arm + 0.015, d.seatDepth / 2),
        UP,
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      length: d.seatDepth,
    });
    const plate: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      sign * half * 0.5,
      d.seatHeight - d.footDrop,
      d.length - wheel - WHEELCHAIR_RECIPE_PLATE / 2,
    );
    builder.rod(
      `hanger-${side}`,
      0.01,
      AutoMovieEngineVector3.create(x, d.seatHeight, d.seatDepth),
      AutoMovieEngineVector3.create(x, plate.y, plate.z),
      { color: frame },
    );
    builder.box(
      `footplate-${side}`,
      AutoMovieEngineVector3.create(half, 0.01, WHEELCHAIR_RECIPE_PLATE),
      plate,
      { color: tyre },
    );
    builder.affordance({
      id: `${side}Footplate`,
      kind: "pedal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.add(
          plate,
          AutoMovieEngineVector3.create(0, 0.005, 0),
        ),
        UP,
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width: half,
    });

    // The rear wheel at the overall width, its axle under the seat's rear edge; a self-propelled chair's rim just inside it.
    const outer: number = sign * (d.width / 2);
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      outer - sign * 0.015,
      wheel,
      0,
    );
    builder.rod(
      `wheel-${side}`,
      wheel,
      AutoMovieEngineVector3.create(outer - sign * 0.03, wheel, 0),
      AutoMovieEngineVector3.create(outer, wheel, 0),
      { color: tyre, surface: "rubber" },
    );
    builder.box(
      `spoke-${side}`,
      AutoMovieEngineVector3.create(0.006, wheel * 1.8, 0.02),
      AutoMovieEngineVector3.create(outer - sign * 0.015, wheel, 0),
      { color: frame },
    );
    builder.affordance({
      id: `${side}Spin`,
      kind: "knob",
      frame: AutoMovieArchetypeFrame.facing(
        centre,
        AutoMovieEngineVector3.create(1, 0, 0),
        UP,
      ),
      extent: null,
      travel: 360,
      parts: [`wheel-${side}`, `spoke-${side}`],
    });
    if (kind === "selfPropelled")
      builder.affordance({
        id: `${side}Rim`,
        kind: "wheel",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.add(
            centre,
            AutoMovieEngineVector3.create(sign * 0.02, 0, 0),
          ),
          AutoMovieEngineVector3.create(-sign, 0, 0),
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
        grip: "power",
        radius: WHEELCHAIR_RECIPE_RIM / 2,
        rides: `${side}Spin`,
      });
    builder.rod(
      `caster-${side}`,
      caster,
      AutoMovieEngineVector3.create(x - 0.015, caster, d.seatDepth),
      AutoMovieEngineVector3.create(x + 0.015, caster, d.seatDepth),
      { color: tyre, surface: "rubber" },
    );
    builder.rod(
      `fork-${side}`,
      0.01,
      AutoMovieEngineVector3.create(x, caster, d.seatDepth),
      AutoMovieEngineVector3.create(x, d.seatHeight, d.seatDepth),
      { color: frame },
    );
  }
  return { success: true, value: builder.build(d.mass, { rests: "rubber" }) };
}
