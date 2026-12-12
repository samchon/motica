import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeSeat } from "../../furniture/AutoMovieArchetypeSeat";
import { CREATE_SEAT_UNITS } from "./CREATE_SEAT_UNITS";
import { SEAT_BANDS } from "./SEAT_BANDS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build the selected seat and expose its measured contact frames. */
export function createSeat(
  params: AutoMovieArchetypeSeat.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSeat.Affordance,
  AutoMovieArchetypeSeat.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const fracture: number | undefined = params.fractureEnergy;
  if (
    fracture !== undefined &&
    !(Number.isFinite(fracture) && fracture > 0)
  )
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "seat",
      axis: "fractureEnergy",
      value: fracture,
      feasible: null,
      reason: "a breakaway seat's authored fracture calibration must be finite and positive",
      fix: "supply a measured or explicitly authored positive energy in joules, or leave it unknown",
    }));
  else if (
    fracture !== undefined &&
    (params.kind === "office" || params.kind === "sofa")
  )
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "seat",
      axis: "fractureEnergy",
      value: fracture,
      feasible: null,
      reason: `a ${NAMES[params.kind]} stands on no legs that break away`,
      fix: "break a seat that stands on legs, or leave the calibration out",
    }));
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSeat.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSeat.Dimension>(
      "seat",
      CREATE_SEAT_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeSeat.Kind = params.kind;
  if (!Object.hasOwn(SEAT_BANDS, kind)) {
    const variant = refuseArchetypeVariant(draw.archetype, "kind", kind, SEAT_BANDS);
    return { ...variant, errors: [...variant.errors, ...refusedArchetypeConstruction(errors).errors] };
  }
  const shared: boolean =
    kind === "bench" || kind === "backlessBench" || kind === "sofa";
  const layouts: readonly number[] = shared ? [1, 2, 3, 4] : [1];
  const requested: number = params.places ?? (shared ? 2 : 1);
  const places: number = requested;
  if (!layouts.includes(places))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "seat",
      axis: "places",
      value: requested,
      feasible: {
        kind: "range",
        minimum: 1,
        maximum: layouts.at(-1)!,
        unit: "",
      },
      reason: `a ${kind} seats ${shared ? "one to four" : "one"}`,
      fix: "give a whole number of places the kind has",
    }));
  const d: Partial<Record<AutoMovieArchetypeSeat.Dimension, number>> =
    draw.dimensions(SEAT_BANDS[kind], SEAT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const height: number = d.seatHeight!;
  const round: boolean = kind === "stool" || kind === "barStool";
  const width: number = d.seatWidth! * places;
  const depth: number = round ? width : d.seatDepth!;
  const back: number | undefined = d.backHeight;
  const arm: number | undefined = d.armHeight;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSeat.Affordance,
    AutoMovieArchetypeSeat.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic:
      kind === "sofa" || kind === "armchair"
        ? "soft"
        : kind === "office"
          ? "plastic"
          : "wood",
    id: params.id,
    name: NAMES[kind],
    draw,
  });

  // The seat: a slab whose top is the sitting surface, round for a stool.
  if (round)
    builder.rod(
      "seat",
      width / 2,
      AutoMovieEngineVector3.create(0, height - SLAB, 0),
      AutoMovieEngineVector3.create(0, height, 0),
      { color: WOOD },
    );
  else
    builder.box(
      "seat",
      AutoMovieEngineVector3.create(width, SLAB, depth),
      AutoMovieEngineVector3.create(0, height - SLAB / 2, 0),
      { color: kind === "sofa" || kind === "armchair" ? CLOTH : WOOD },
    );
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, depth / 2),
    ),
    extent: null,
    depth,
    width,
    ...(back === undefined ? {} : { back }),
    // A bar stool's sitter rests each foot on its own half of the footrest.
    ...(kind === "barStool"
      ? { footrests: { left: "leftFootrest", right: "rightFootrest" } }
      : {}),
  });

  // What carries the seat: a column on a five-star base, a plinth, or four legs.
  if (kind === "office") {
    builder.rod(
      "column",
      0.03,
      AutoMovieEngineVector3.create(0, 0.08, 0),
      AutoMovieEngineVector3.create(0, height - SLAB, 0),
      { color: METAL },
    );
    for (let k: number = 0; k < 5; k++) {
      const angle: number = (2 * Math.PI * k) / 5;
      builder.rod(
        `spoke-${k}`,
        0.02,
        AutoMovieEngineVector3.create(0, 0.08, 0),
        AutoMovieEngineVector3.create(
          BASE_RADIUS * Math.sin(angle),
          0.04,
          BASE_RADIUS * Math.cos(angle),
        ),
        { color: METAL },
      );
    }
  } else if (kind === "sofa")
    builder.box(
      "plinth",
      AutoMovieEngineVector3.create(width, height - SLAB, depth),
      AutoMovieEngineVector3.create(0, (height - SLAB) / 2, 0),
      { color: CLOTH, density: 0.4 },
    );
  else {
    const x: number = width / 2 - LEG * (round ? 3 : 1);
    const z: number = (round ? width : depth) / 2 - LEG * (round ? 3 : 1);
    for (const [name, sx, sz] of LEGS)
      builder.rod(
        name,
        LEG,
        AutoMovieEngineVector3.create(sx * x, 0, sz * z),
        AutoMovieEngineVector3.create(sx * x, height - SLAB, sz * z),
        { color: WOOD },
      );
    if (kind === "barStool") {
      const rest: number = height - d.footrestDrop!;
      builder.rod(
        "footrest",
        0.012,
        AutoMovieEngineVector3.create(-x, rest, z),
        AutoMovieEngineVector3.create(x, rest, z),
        { color: METAL },
      );
      builder.affordance({
        id: "footrest",
        kind: "bar",
        symmetry: "round",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(0, rest, z),
        ),
        extent: null,
        length: 2 * x,
        aperture: 0.024,
      });
      // Each half of the bar, the one a foot rests on, its frame at the
      // half's middle.
      for (const [id, sx] of [
        ["leftFootrest", 1],
        ["rightFootrest", -1],
      ] as const)
        builder.affordance({
          id,
          kind: "bar",
          symmetry: "round",
          frame: AutoMovieArchetypeFrame.upright(
            AutoMovieEngineVector3.create((sx * x) / 2, rest, z),
          ),
          extent: null,
          length: x,
          aperture: 0.024,
        });
    }
  }

  // The back: a panel rising from the seat's rear edge, leaned on from the front and gripped along its top.
  if (back !== undefined) {
    const z: number = -depth / 2 - PANEL / 2;
    builder.box(
      "back",
      AutoMovieEngineVector3.create(width, back, PANEL),
      AutoMovieEngineVector3.create(0, height + back / 2, z),
      { color: kind === "sofa" || kind === "armchair" ? CLOTH : WOOD },
    );
    builder.affordance({
      id: "back",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height + back / 2, -depth / 2),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width,
      depth: back,
    });
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height + back - PANEL / 2, z),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: PANEL,
      length: width,
    });
  }

  // The arms: a pad on each side at the arm height above the seat.
  if (arm !== undefined)
    for (const [side, sign] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      const x: number = sign * (width / 2 + ARM / 2);
      const solid: boolean = kind !== "office";
      builder.box(
        `arm-${side}`,
        AutoMovieEngineVector3.create(
          ARM,
          solid ? height + arm : PANEL,
          depth * 0.7,
        ),
        AutoMovieEngineVector3.create(
          x,
          solid ? (height + arm) / 2 : height + arm - PANEL / 2,
          -depth * 0.15,
        ),
        { color: solid ? CLOTH : METAL, density: solid ? 0.4 : 1 },
      );
      if (!solid)
        builder.rod(
          `arm-post-${side}`,
          0.012,
          AutoMovieEngineVector3.create(
            sign * (width / 2 - LEG),
            height - SLAB / 2,
            -depth * 0.15,
          ),
          AutoMovieEngineVector3.create(x, height + arm - PANEL, -depth * 0.15),
          { color: METAL },
        );
      builder.affordance({
        id: `${side}Arm`,
        kind: "surface",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(x, height + arm, -depth * 0.15),
        ),
        extent: null,
        width: ARM,
        depth: depth * 0.7,
      });
    }

  // A bench or a sofa is also lain on, along its length.
  if (shared)
    builder.affordance({
      id: "lie",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, height, 0),
      ),
      extent: null,
      width,
      depth,
    });
  if (fracture === undefined) return { success: true, value: builder.build(d.mass! * places) };

  // A breakaway seat: each leg, the back with its contacts, each arm with its
  // pad and a bar stool's footrest with its halves leave as their own
  // fragments; the seat stays.
  builder.fracture([
    ...LEGS.map(
      ([leg]: ISeatLeg): AutoMovieArchetypeFracture.ISet => ({
        id: leg,
        parts: [leg],
      }),
    ),
    ...(back === undefined
      ? []
      : [{ id: "back", parts: ["back"], affordances: ["back", "grip"] }]),
    ...(arm === undefined
      ? []
      : (["left", "right"] as const).map(
          (side: "left" | "right"): AutoMovieArchetypeFracture.ISet => ({
            id: `arm-${side}`,
            parts: [`arm-${side}`],
            affordances: [`${side}Arm`],
          }),
        )),
    ...(kind === "barStool"
      ? [
          {
            id: "footrest",
            parts: ["footrest"],
            affordances: ["footrest", "leftFootrest", "rightFootrest"],
          },
        ]
      : []),
  ]);
  return { success: true, value: builder.build(d.mass! * places, { outcome: { fracture } }) };
}

/**
 * A leg's part id and the signs of its corner across and along the seat.
 */
type ISeatLeg = readonly [id: string, across: 1 | -1, along: 1 | -1];

/**
 * The legs of every seat that stands on legs, in the order they are built.
 */
const LEGS: readonly ISeatLeg[] = [
  ["leg-front-left", 1, 1],
  ["leg-front-right", -1, 1],
  ["leg-back-left", 1, -1],
  ["leg-back-right", -1, -1],
];

/**
 * The readable name of each kind.
 */
const NAMES: Readonly<Record<AutoMovieArchetypeSeat.Kind, string>> = {
  dining: "dining chair",
  office: "office chair",
  armchair: "armchair",
  stool: "stool",
  barStool: "bar stool",
  bench: "bench",
  backlessBench: "backless bench",
  sofa: "sofa",
};

/**
 * Thickness of the seat slab, metres: picture only.
 */
const SLAB: number = 0.04;

/**
 * Thickness of a back panel, metres: also the width a hand grips along its top.
 */
const PANEL: number = 0.03;

/**
 * Radius of a leg, metres: picture only.
 */
const LEG: number = 0.02;

/**
 * Width of an armrest pad, metres: the 50 mm minimum of EN 1335-1:2020 Table 2.
 */
const ARM: number = 0.05;

/**
 * Reach of an office chair's five-star base from its column, metres: inside the
 * 415 mm underframe limit of EN 1335-1:2020 Table 2.
 */
const BASE_RADIUS: number = 0.3;

/**
 * Flat colours, sRGB.
 */
const WOOD: string = "#a9825a";

/**
 * The colour of upholstery.
 */
const CLOTH: string = "#6f7f93";

/**
 * The colour of metal parts.
 */
const METAL: string = "#5b5f66";
