import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeAircraft } from "../../vehicles/AutoMovieArchetypeAircraft";
import { fuselageStation } from "../vehicle-structures/fuselageStation";
import { AIRCRAFT_BANDS } from "./AIRCRAFT_BANDS";
import { AIRCRAFT_UNITS } from "./AIRCRAFT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build the high-wing light aircraft standing on its gear. */
export function createAircraft(
  params: AutoMovieArchetypeAircraft.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeAircraft.Affordance,
  AutoMovieArchetypeAircraft.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeAircraft.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeAircraft.Dimension>(
      "aircraft",
      AIRCRAFT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeAircraft.Dimension, number>> =
    draw.dimensions(AIRCRAFT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { length, span, height } = d;

  // Stations along +Z from the main axle: the spinner's tip, the propeller's
  // plane, the firewall, the wing's leading and trailing edges and the tail.
  const tip: number = SPINNER_AHEAD * length;
  const propeller: number = tip - SPINNER_RADIUS;
  const firewall: number = FIREWALL_AHEAD * length;
  const chord: number = WING_AREA / span;
  const lead: number = WING_LEAD_AHEAD * length;
  const trail: number = lead - chord;
  const tail: number = tip - length;

  // Heights: the propeller's axis clears the ground by the POH's clearance
  // with a blade straight down.
  const axis: number = PROPELLER_CLEARANCE + PROPELLER_DIAMETER / 2;
  const bottom: number = FUSELAGE_BOTTOM * height;
  const roof: number = ROOF * height;
  const cowl: number = axis + COWL_HALF_HEIGHT;
  const half: number = (FUSELAGE_WIDTH * span) / 2;
  const tailBottom: number = TAIL_BOTTOM * height;
  const tailTop: number = TAIL_TOP * height;
  const tailHalf: number = TAIL_HALF_WIDTH * half;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeAircraft.Affordance,
    AutoMovieArchetypeAircraft.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: "aircraft",
    draw,
  });

  // The cowling from the firewall to the spinner, narrowing round the axis.
  builder.convex(
    "cowling",
    [
      ...fuselageStation(firewall, bottom, cowl, half),
      ...fuselageStation(propeller, axis - COWL_HALF_HEIGHT, cowl, COWL_HALF_WIDTH * half),
    ],
    undefined,
    { color: BODY },
  );
  // The cabin from the firewall to the wing's trailing edge; the windshield
  // rises from the cowling's top to the roof at the wing's leading edge.
  builder.convex(
    "cabin",
    [
      ...fuselageStation(firewall, bottom, cowl, half),
      ...fuselageStation(lead, bottom, roof, half),
      ...fuselageStation(trail, bottom, roof, half),
    ],
    undefined,
    { color: BODY },
  );
  // The tailcone from the cabin's back to the tail, its floor rising.
  builder.convex(
    "tailcone",
    [
      ...fuselageStation(trail, bottom, roof, half),
      ...fuselageStation(tail, tailBottom, tailTop, tailHalf),
    ],
    undefined,
    { color: BODY },
  );

  // One wing across the roof, tip to tip, its chord the POH's area over the
  // span; a strut braces each half from the cabin's floor.
  const thickness: number = WING_THICKNESS * chord;
  builder.box(
    "wing",
    AutoMovieEngineVector3.create(span, thickness, chord),
    AutoMovieEngineVector3.create(0, roof + thickness / 2, lead - chord / 2),
    { color: BODY },
  );
  const strut: number = lead - STRUT_CHORD * chord;
  for (const [side, x] of SIDES)
    builder.rod(
      `${side}-strut`,
      STRUT_RADIUS,
      AutoMovieEngineVector3.create(x * half, bottom + STRUT_ROOT * (roof - bottom), strut),
      AutoMovieEngineVector3.create(x * STRUT_REACH * (span / 2), roof, strut),
      { color: TRIM },
    );

  // The tailplane on the tailcone's top and the fin above it, its leading
  // edge swept back to its tip at the overall height.
  const tailplane: number = TAILPLANE_CHORD * length;
  builder.box(
    "tailplane",
    AutoMovieEngineVector3.create(
      TAILPLANE_SPAN * length,
      TAILPLANE_THICKNESS * tailplane,
      tailplane,
    ),
    AutoMovieEngineVector3.create(0, tailTop, tail + tailplane / 2),
    { color: BODY },
  );
  builder.convex(
    "fin",
    [FIN_THICKNESS / 2, -FIN_THICKNESS / 2].flatMap((x: number): IAutoMovieVector3[] => [
      AutoMovieEngineVector3.create(x, tailTop, tail),
      AutoMovieEngineVector3.create(x, tailTop, tail + FIN_ROOT * length),
      AutoMovieEngineVector3.create(x, height, tail + FIN_TIP * length),
      AutoMovieEngineVector3.create(x, height, tail),
    ]),
    undefined,
    { color: BODY },
  );

  // The tricycle gear: a spring leg and wheel each side under the cabin, on
  // the axle at Z = 0, and the nose wheel the POH's wheelbase ahead.
  const track: number = TRACK * span;
  for (const [side, x] of SIDES) {
    builder.rod(
      `${side}-gear-leg`,
      GEAR_LEG_RADIUS,
      AutoMovieEngineVector3.create(x * half, bottom, 0),
      AutoMovieEngineVector3.create(x * (track / 2 - TYRE_WIDTH / 2), MAIN_TYRE_RADIUS, 0),
      { color: TRIM },
    );
    builder.rod(
      `${side}-wheel`,
      MAIN_TYRE_RADIUS,
      AutoMovieEngineVector3.create(x * (track / 2 - TYRE_WIDTH / 2), MAIN_TYRE_RADIUS, 0),
      AutoMovieEngineVector3.create(x * (track / 2 + TYRE_WIDTH / 2), MAIN_TYRE_RADIUS, 0),
      { color: TYRE },
    );
  }
  const noseFloor: number =
    bottom +
    ((axis - COWL_HALF_HEIGHT - bottom) * (WHEELBASE - firewall)) / (propeller - firewall);
  builder.rod(
    "nose-gear-leg",
    GEAR_LEG_RADIUS,
    AutoMovieEngineVector3.create(0, noseFloor, WHEELBASE),
    AutoMovieEngineVector3.create(0, NOSE_TYRE_RADIUS, WHEELBASE),
    { color: TRIM },
  );
  builder.rod(
    "nose-wheel",
    NOSE_TYRE_RADIUS,
    AutoMovieEngineVector3.create(-TYRE_WIDTH / 2, NOSE_TYRE_RADIUS, WHEELBASE),
    AutoMovieEngineVector3.create(TYRE_WIDTH / 2, NOSE_TYRE_RADIUS, WHEELBASE),
    { color: TYRE },
  );

  // The two-bladed propeller at rest with its blades upright, and its
  // spinner, turning about +Z on the `propeller` crank.
  builder.ball("spinner", SPINNER_RADIUS, AutoMovieEngineVector3.create(0, axis, propeller), {
    color: SPINNER,
  });
  for (const [blade, y] of [
    ["upper-blade", 1],
    ["lower-blade", -1],
  ] as const)
    builder.box(
      blade,
      AutoMovieEngineVector3.create(BLADE_CHORD, PROPELLER_DIAMETER / 2, BLADE_THICKNESS),
      AutoMovieEngineVector3.create(0, axis + (y * PROPELLER_DIAMETER) / 4, propeller),
      { color: BLADE },
    );
  builder.affordance({
    id: "propeller",
    kind: "crank",
    extent: null,
    parts: ["spinner", "upper-blade", "lower-blade"],
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, axis, propeller),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
  });

  return { success: true, value: builder.build(d.mass) };
}

/** The two sides, left at +X. */
const SIDES = [
  ["left", 1],
  ["right", -1],
] as const;

/**
 * The Cessna 172S POH, section 1 (Textron Aviation, 172S Pilot's Operating
 * Handbook): the propeller's 76 in diameter, its 11.25 in ground clearance,
 * the 65 in wheelbase and the 174 sq ft wing area, in metres.
 */
const PROPELLER_DIAMETER: number = 76 * 0.0254;

/** See `PROPELLER_DIAMETER`. */
const PROPELLER_CLEARANCE: number = 11.25 * 0.0254;

/** See `PROPELLER_DIAMETER`. */
const WHEELBASE: number = 65 * 0.0254;

/** See `PROPELLER_DIAMETER`. */
const WING_AREA: number = 174 * 0.3048 ** 2;

/**
 * Stations ahead of the main axle as shares of the length, provisional, read
 * off the type's three-view: the spinner's tip, the firewall and the wing's
 * leading edge.
 */
const SPINNER_AHEAD: number = 0.3;

/** See `SPINNER_AHEAD`. */
const FIREWALL_AHEAD: number = 0.18;

/** See `SPINNER_AHEAD`. */
const WING_LEAD_AHEAD: number = 0.1;

/**
 * Heights as shares of the overall height, provisional, read off the type's
 * three-view: the fuselage's floor, the cabin's roof under the wing and the
 * tail's floor and top.
 */
const FUSELAGE_BOTTOM: number = 0.25;

/** See `FUSELAGE_BOTTOM`. */
const ROOF: number = 0.72;

/** See `FUSELAGE_BOTTOM`. */
const TAIL_BOTTOM: number = 0.42;

/** See `FUSELAGE_BOTTOM`. */
const TAIL_TOP: number = 0.53;

/**
 * Widths, provisional: the fuselage's as a share of the span, the tail's and
 * the cowling's front as shares of the fuselage's.
 */
const FUSELAGE_WIDTH: number = 0.1;

/** See `FUSELAGE_WIDTH`. */
const TAIL_HALF_WIDTH: number = 0.15;

/** See `FUSELAGE_WIDTH`. */
const COWL_HALF_WIDTH: number = 0.55;

/** The cowling's half-height round the propeller's axis, metres, provisional. */
const COWL_HALF_HEIGHT: number = 0.25;

/**
 * The wing, provisional: its thickness as a share of the chord, each strut's
 * place as a share of the chord behind the leading edge, its root as a share
 * of the cabin's height and its reach as a share of the half-span.
 */
const WING_THICKNESS: number = 0.12;

/** See `WING_THICKNESS`. */
const STRUT_CHORD: number = 0.3;

/** See `WING_THICKNESS`. */
const STRUT_ROOT: number = 0.2;

/** See `WING_THICKNESS`. */
const STRUT_REACH: number = 0.55;

/** A strut's radius, metres, provisional. */
const STRUT_RADIUS: number = 0.04;

/**
 * The tail, provisional, as shares of the length: the tailplane's span and
 * chord and the fin's root and tip chords; the tailplane's thickness as a
 * share of its chord and the fin's thickness in metres.
 */
const TAILPLANE_SPAN: number = 0.42;

/** See `TAILPLANE_SPAN`. */
const TAILPLANE_CHORD: number = 0.13;

/** See `TAILPLANE_SPAN`. */
const TAILPLANE_THICKNESS: number = 0.08;

/** See `TAILPLANE_SPAN`. */
const FIN_ROOT: number = 0.17;

/** See `TAILPLANE_SPAN`. */
const FIN_TIP: number = 0.07;

/** See `TAILPLANE_SPAN`. */
const FIN_THICKNESS: number = 0.08;

/**
 * The gear, provisional: the main track as a share of the span, the 6.00-6
 * main and 5.00-5 nose tyres' radii, a tyre's width and a leg's radius, in
 * metres.
 */
const TRACK: number = 0.23;

/** See `TRACK`. */
const MAIN_TYRE_RADIUS: number = 0.22;

/** See `TRACK`. */
const NOSE_TYRE_RADIUS: number = 0.18;

/** See `TRACK`. */
const TYRE_WIDTH: number = 0.15;

/** See `TRACK`. */
const GEAR_LEG_RADIUS: number = 0.03;

/** The propeller, provisional: the spinner's radius and a blade's chord and thickness, metres. */
const SPINNER_RADIUS: number = 0.17;

/** See `SPINNER_RADIUS`. */
const BLADE_CHORD: number = 0.12;

/** See `SPINNER_RADIUS`. */
const BLADE_THICKNESS: number = 0.03;

/** Colours: a white body, grey struts and legs, black tyres and blades, a red spinner. */
const BODY: string = "#ecebe6";

/** See `BODY`. */
const TRIM: string = "#b9b9b4";

/** See `BODY`. */
const TYRE: string = "#1d1d1d";

/** See `BODY`. */
const BLADE: string = "#2b2b2b";

/** See `BODY`. */
const SPINNER: string = "#9b2328";
