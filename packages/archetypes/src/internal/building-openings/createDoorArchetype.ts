import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeDoor } from "../../architecture/AutoMovieArchetypeDoor";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { CREATE_DOOR_MEASURES_BREAKING } from "./CREATE_DOOR_MEASURES_BREAKING";
import { CREATE_DOOR_MEASURES_PLATE } from "./CREATE_DOOR_MEASURES_PLATE";
import { CREATE_DOOR_MEASURES_PLATE_HEIGHT } from "./CREATE_DOOR_MEASURES_PLATE_HEIGHT";
import { CREATE_DOOR_MEASURES_PULL } from "./CREATE_DOOR_MEASURES_PULL";
import { CREATE_DOOR_MEASURES_PULL_HEIGHT } from "./CREATE_DOOR_MEASURES_PULL_HEIGHT";
import { DOOR_BANDS } from "./DOOR_BANDS";
import { DOOR_BAR as BAR } from "./DOOR_BAR";
import { DOOR_LEAF } from "./DOOR_LEAF";
import { DOOR_SIZES } from "./DOOR_SIZES";
import { DOOR_UNITS } from "./DOOR_UNITS";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Creates a framed door with a moving leaf and matching hand contacts. */
export function createDoorArchetype(
  params: AutoMovieArchetypeDoor.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDoor.Affordance,
  AutoMovieArchetypeDoor.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDoor.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDoor.Dimension>(
      "door",
      DOOR_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeDoor.Kind = params.kind ?? "hinged";
  const hinge = params.hinge ?? "right";
  const hardware: AutoMovieArchetypeDoor.Hardware =
    kind === "sliding" ? "plate" : (params.hardware ?? "lever");
  const s: number = hinge === "right" ? 1 : -1;
  const variant: AutoMovieArchetypeDoor.Hardware | "sliding" =
    kind === "sliding" ? "sliding" : hardware;
  const usableKind: boolean = kind === "sliding" || kind === "hinged";
  const usableHardware: boolean = hardware === "lever" || hardware === "knob" || hardware === "plate";
  if (!usableKind) choice("kind", kind, ["hinged", "sliding"]);
  if (hinge !== "right" && hinge !== "left") choice("hinge", hinge, ["right", "left"]);
  if (!usableHardware) choice("hardware", hardware, ["lever", "knob", "plate"]);
  if (kind === "sliding" && params.hardware !== undefined)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "door",
      axis: "hardware",
      value: params.hardware,
      feasible: null,
      reason: "a sliding leaf has its own pull bars",
      fix: "omit hinged hardware on a sliding leaf",
    }));
  function choice(name: string, value: string, values: string[]): void {
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "door",
      axis: name,
      value,
      feasible: { kind: "alternatives", values },
      reason: `the door has no supported ${name} with this value`,
      fix: `choose one of the listed ${name} values`,
    }));
  }
  const usableVariant: boolean = usableKind && usableHardware;
  /**
   * One axis of the door's read sizes, given or picked whole.
   */
  function axis<Name extends string>(
    name: string,
    given: Name | undefined,
    models:
      | Readonly<
          Partial<
            Record<
              Name,
              Readonly<
                Partial<Record<AutoMovieArchetypeDoor.Dimension, number>>
              >
            >
          >
        >
      | undefined,
  ): Readonly<Partial<Record<AutoMovieArchetypeDoor.Dimension, number>>> {
    return draw.model<Name>(name, given, models).figures;
  }
  const d: Partial<Record<AutoMovieArchetypeDoor.Dimension, number>> = {
    ...draw.dimensions(
      usableVariant ? DOOR_BANDS[variant] : DOOR_LEAF,
      usableVariant ? DOOR_BANDS : undefined,
    ),
    ...axis("nominalWidth", params.nominalWidth, DOOR_SIZES.width),
    ...axis("nominalHeight", params.nominalHeight, DOOR_SIZES.height),
    ...axis(
      "nominalThickness",
      params.nominalThickness,
      DOOR_SIZES.thickness,
    ),
    ...(usableVariant
      ? {
          ...axis("latchBackset", params.latchBackset, DOOR_SIZES.backset[variant]),
          ...axis("lever", params.lever, DOOR_SIZES.lever[variant]),
        }
      : {}),
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const width: number = d.width!;
  const height: number = d.height!;
  const thick: number = d.thickness!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDoor.Affordance,
    AutoMovieArchetypeDoor.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: kind === "sliding" ? "sliding door" : "hinged door",
    draw,
  });

  // The frame: two jambs and a head round the leaf.
  const jamb: number = 0.05;
  for (const side of [1, -1] as const) {
    // A sliding leaf runs out past the side it opens toward, where the frame has no jamb.
    if (kind === "sliding" && side === s) continue;
    builder.box(
      side === 1 ? "jamb-left" : "jamb-right",
      AutoMovieEngineVector3.create(jamb, height + jamb, 0.1),
      AutoMovieEngineVector3.create(
        side * (width / 2 + jamb / 2),
        (height + jamb) / 2,
        0,
      ),
      { color: "#d8d2c4" },
    );
  }
  builder.box(
    "head",
    AutoMovieEngineVector3.create(width, jamb, 0.1),
    AutoMovieEngineVector3.create(0, height + jamb / 2, 0),
    { color: "#d8d2c4" },
  );
  builder.box(
    "leaf",
    AutoMovieEngineVector3.create(width, height, thick),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    { color: "#b08a60" },
  );

  // The leaf's articulation: the leaf and the fixed hardware are its parts, and the levers or knobs ride it through the one latch their spindle is.
  const moving: string[] = ["leaf"];
  const latched: string[] = [];
  const carrier: "hinge" | "slide" = kind === "sliding" ? "slide" : "hinge";
  const x: number = -s * (width / 2 - (d.backset ?? 0.07));
  const y: number = d.hardwareHeight ?? CREATE_DOOR_MEASURES_PULL_HEIGHT;
  const clear: number = kind === "sliding" ? width - 0.1 : width - thick;
  builder.affordance({
    id: "aperture",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        (-s * (kind === "sliding" ? 0.1 : thick)) / 2,
        0,
        0,
      ),
    ),
    extent: null,
    width: clear,
    height,
  });

  /**
   * One face's hardware: the part or parts and the contact a hand takes.
   */
  function face(id: "pull" | "push", z: 1 | -1): void {
    const out: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 0, z);
    const on: number = (z * thick) / 2;
    if (hardware === "lever" || hardware === "knob") {
      const off: number = on + z * d.projection!;
      latched.push(`${id}-stem`, `${id}-grip`);
      builder.rod(
        `${id}-stem`,
        BAR,
        AutoMovieEngineVector3.create(x, y, on),
        AutoMovieEngineVector3.create(x, y, off),
        { color: "#8a8d91" },
      );
      if (hardware === "lever")
        builder.rod(
          `${id}-grip`,
          BAR,
          AutoMovieEngineVector3.create(x, y, off),
          AutoMovieEngineVector3.create(x + s * d.grip!, y, off),
          { color: "#8a8d91", round: true },
        );
      else
        builder.ball(
          `${id}-grip`,
          d.grip! / 2,
          AutoMovieEngineVector3.create(x, y, off),
          {
            color: "#8a8d91",
          },
        );
      builder.affordance({
        id,
        kind: "handle",
        symmetry: "none",
        frame:
          hardware === "lever"
            ? AutoMovieArchetypeFrame.facing(
                AutoMovieEngineVector3.create(x + (s * d.grip!) / 2, y, off),
                AutoMovieEngineVector3.create(0, 1, 0),
                AutoMovieEngineVector3.create(s, 0, 0),
              )
            : AutoMovieArchetypeFrame.facing(
                AutoMovieEngineVector3.create(x, y, off),
                out,
                AutoMovieEngineVector3.create(0, 1, 0),
              ),
        extent: null,
        grip: "power",
        aperture: hardware === "lever" ? 2 * BAR : d.grip!,
        ...(hardware === "lever" ? { length: d.grip! } : {}),
        rides: "latch",
      });
      return;
    }

    // Push-and-pull hardware and a sliding door's pulls: a plate to push on, or an upright bar to pull.
    if (id === "push" && kind === "hinged") {
      const plate: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        x,
        CREATE_DOOR_MEASURES_PLATE_HEIGHT,
        on - 0.001,
      );
      builder.box(
        "push-plate",
        AutoMovieEngineVector3.create(
          CREATE_DOOR_MEASURES_PLATE.width,
          CREATE_DOOR_MEASURES_PLATE.height,
          0.002,
        ),
        plate,
        { color: "#8a8d91" },
      );
      moving.push("push-plate");
      builder.affordance({
        id,
        kind: "surface",
        frame: AutoMovieArchetypeFrame.facing(
          plate,
          out,
          AutoMovieEngineVector3.create(-z, 0, 0),
        ),
        extent: null,
        width: CREATE_DOOR_MEASURES_PLATE.width,
        depth: CREATE_DOOR_MEASURES_PLATE.height,
        rides: carrier,
      });
      return;
    }
    const off: number =
      on + z * (CREATE_DOOR_MEASURES_PULL.clearance + BAR);
    builder.rod(
      `${id}-bar`,
      BAR,
      AutoMovieEngineVector3.create(
        x,
        y - CREATE_DOOR_MEASURES_PULL.length / 2,
        off,
      ),
      AutoMovieEngineVector3.create(
        x,
        y + CREATE_DOOR_MEASURES_PULL.length / 2,
        off,
      ),
      { color: "#8a8d91" },
    );
    moving.push(`${id}-bar`);
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, y, off),
        out,
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * BAR,
      length: CREATE_DOOR_MEASURES_PULL.length,
      rides: carrier,
    });
  }
  face("pull", 1);
  face("push", -1);

  // One spindle joins the two levers or knobs. Its frame sits on the face its axis points out of, the axis about which a positive turn takes a lever's arm (toward s on X) down.
  if (latched.length > 0)
    builder.affordance({
      id: "latch",
      kind: "knob",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, y, (-s * thick) / 2),
        AutoMovieEngineVector3.create(0, 0, -s),
        AutoMovieEngineVector3.create(s, 0, 0),
      ),
      extent: null,
      travel: d.latchTurn!,
      parts: latched,
      rides: carrier,
    });

  if (kind === "sliding")
    builder.affordance({
      id: "slide",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, y, thick / 2),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(s, 0, 0),
      ),
      extent: null,
      travel: clear,
      parts: moving,
    });
  else
    builder.affordance({
      id: "hinge",
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((s * width) / 2, y, thick / 2),
        AutoMovieEngineVector3.create(0, s, 0),
        AutoMovieEngineVector3.create(-s, 0, 0),
      ),
      extent: null,
      travel: d.swing!,
      parts: moving,
    });
  // A hinged leaf leaves its frame whole, with its hardware, at the energy a ram breaks an unreinforced softwood frame (`AutoMovieArchetypeDoor.BREAKING`); the frame stays.
  if (kind === "hinged") {
    builder.fracture([{ id: "leaf", parts: [...moving, ...latched] }]);
    return {
    success: true,
    value: builder.build(d.mass!, {
        outcome: { fracture: CREATE_DOOR_MEASURES_BREAKING },
      }),
  };
  }
  return { success: true, value: builder.build(d.mass!) };
}
