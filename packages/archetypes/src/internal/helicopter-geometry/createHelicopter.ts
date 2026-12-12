import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeHelicopter } from "../../vehicles/AutoMovieArchetypeHelicopter";
import { fuselageStation } from "../vehicle-structures/fuselageStation";
import { HELICOPTER_BANDS } from "./HELICOPTER_BANDS";
import { HELICOPTER_UNITS } from "./HELICOPTER_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build the light helicopter standing on its skids. */
export function createHelicopter(
  params: AutoMovieArchetypeHelicopter.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHelicopter.Affordance,
  AutoMovieArchetypeHelicopter.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHelicopter.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHelicopter.Dimension>(
      "helicopter",
      HELICOPTER_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeHelicopter.Dimension, number>> =
    draw.dimensions(HELICOPTER_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { length, width, height, rotor, tailRotor } = d;

  // The overall length runs from the main rotor's tip ahead of the mast to
  // the tail rotor's tip behind its hub; the hub tops the height.
  const hub: number = height - HUB_CAP;
  const tail: number = -(length - rotor / 2 - tailRotor / 2);
  const nose: number = NOSE_AHEAD * length;
  const shoulder: number = nose - SHOULDER_BEHIND * length;
  const back: number = -CABIN_BACK * length;
  const floor: number = FLOOR * height;
  const roof: number = ROOF * height;
  const half: number = width / 2;
  const boom: number = BOOM * height;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHelicopter.Affordance,
    AutoMovieArchetypeHelicopter.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: "helicopter",
    draw,
  });

  // The cabin's bubble: a narrow chin at the nose, its full section from the
  // windshield's top back to the engine bay.
  builder.convex(
    "cabin",
    [
      ...fuselageStation(
        nose,
        floor + CHIN * (roof - floor),
        floor + NOSE_TOP * (roof - floor),
        NOSE_HALF * half,
      ),
      ...fuselageStation(shoulder, floor, roof, half),
      ...fuselageStation(back, floor, roof, half),
    ],
    undefined,
    { color: BODY },
  );
  // The mast from the roof to the hub.
  builder.rod(
    "mast",
    MAST_RADIUS,
    AutoMovieEngineVector3.create(0, roof, 0),
    AutoMovieEngineVector3.create(0, hub, 0),
    { color: TRIM },
  );
  // The tailboom from the engine bay to the tail rotor's hub, narrowing.
  const boomHalf: number = BOOM_HALF * half;
  builder.convex(
    "tailboom",
    [
      ...fuselageStation(back, boom - boomHalf, boom + boomHalf, boomHalf),
      ...fuselageStation(
        tail,
        boom - BOOM_TAPER * boomHalf,
        boom + BOOM_TAPER * boomHalf,
        BOOM_TAPER * boomHalf,
      ),
    ],
    undefined,
    { color: BODY },
  );
  // The fin above and below the boom's end, clear of the tail rotor's disc.
  const fin: number = FIN * length;
  builder.convex(
    "fin",
    [FIN_THICKNESS / 2, -FIN_THICKNESS / 2].flatMap((x: number): IAutoMovieVector3[] => [
      AutoMovieEngineVector3.create(x, boom - fin, tail),
      AutoMovieEngineVector3.create(x, boom + fin, tail),
      AutoMovieEngineVector3.create(x, boom, tail + fin),
    ]),
    undefined,
    { color: BODY },
  );

  // The skids: a tube each side along the body and two cross tubes up to
  // the cabin's floor.
  const tread: number = TREAD * width;
  for (const [side, x] of SIDES) {
    builder.rod(
      `${side}-skid`,
      SKID_RADIUS,
      AutoMovieEngineVector3.create((x * tread) / 2, SKID_RADIUS, nose - SKID_AHEAD * length),
      AutoMovieEngineVector3.create((x * tread) / 2, SKID_RADIUS, back),
      { color: TRIM },
    );
    for (const [cross, z] of [
      ["front", shoulder],
      ["rear", back + SKID_RADIUS * 4],
    ] as const)
      builder.rod(
        `${side}-${cross}-cross-tube`,
        SKID_RADIUS,
        AutoMovieEngineVector3.create((x * tread) / 2, SKID_RADIUS, z),
        AutoMovieEngineVector3.create(x * half, floor, z),
        { color: TRIM },
      );
  }

  // The main rotor's two blades across the body at rest and its hub,
  // turning about +Y on the `mainRotor` crank.
  builder.ball("rotor-hub", HUB_RADIUS, AutoMovieEngineVector3.create(0, hub, 0), {
    color: TRIM,
  });
  for (const [blade, x] of SIDES)
    builder.box(
      `${blade}-rotor-blade`,
      AutoMovieEngineVector3.create(rotor / 2, BLADE_THICKNESS, MAIN_CHORD),
      AutoMovieEngineVector3.create((x * rotor) / 4, hub, 0),
      { color: BLADE },
    );
  builder.affordance({
    id: "mainRotor",
    kind: "crank",
    extent: null,
    parts: ["rotor-hub", "left-rotor-blade", "right-rotor-blade"],
    frame: AutoMovieArchetypeFrame.upright(AutoMovieEngineVector3.create(0, hub, 0)),
  });

  // The tail rotor on the boom's left (+X) side, its two blades upright at
  // rest, turning about +X on the `tailRotor` crank.
  const tailHub: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    BOOM_TAPER * boomHalf + TAIL_HUB_OFFSET,
    boom,
    tail,
  );
  for (const [blade, y] of [
    ["upper-tail-blade", 1],
    ["lower-tail-blade", -1],
  ] as const)
    builder.box(
      blade,
      AutoMovieEngineVector3.create(BLADE_THICKNESS, tailRotor / 2, TAIL_CHORD),
      AutoMovieEngineVector3.create(tailHub.x, boom + (y * tailRotor) / 4, tail),
      { color: BLADE },
    );
  builder.affordance({
    id: "tailRotor",
    kind: "crank",
    extent: null,
    parts: ["upper-tail-blade", "lower-tail-blade"],
    frame: AutoMovieArchetypeFrame.facing(
      tailHub,
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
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
 * Stations as shares of the length, provisional, read off the type's
 * three-view: the nose ahead of the mast, the windshield's top behind the
 * nose, the cabin's back behind the mast, the skids' front behind the nose
 * and the fin's half-height.
 */
const NOSE_AHEAD: number = 0.16;

/** See `NOSE_AHEAD`. */
const SHOULDER_BEHIND: number = 0.07;

/** See `NOSE_AHEAD`. */
const CABIN_BACK: number = 0.06;

/** See `NOSE_AHEAD`. */
const SKID_AHEAD: number = 0.03;

/** See `NOSE_AHEAD`. */
const FIN: number = 0.05;

/**
 * Heights as shares of the overall height, provisional: the cabin's floor and
 * roof and the tailboom's axis.
 */
const FLOOR: number = 0.15;

/** See `FLOOR`. */
const ROOF: number = 0.64;

/** See `FLOOR`. */
const BOOM: number = 0.42;

/**
 * The nose's section, provisional: its chin and top as shares of the cabin's
 * height and its half-width as a share of the hull's.
 */
const CHIN: number = 0.15;

/** See `CHIN`. */
const NOSE_TOP: number = 0.6;

/** See `CHIN`. */
const NOSE_HALF: number = 0.4;

/**
 * The tailboom, provisional: its half-section at the cabin as a share of the
 * hull's half-width and its taper to the tail.
 */
const BOOM_HALF: number = 0.25;

/** See `BOOM_HALF`. */
const BOOM_TAPER: number = 0.4;

/** The skids' tread as a share of the hull's width, provisional. */
const TREAD: number = 1.7;

/**
 * Metres, provisional: the hub's cap above the blades, the hub's and mast's
 * radii, a skid tube's radius, the main and tail blades' chords, a blade's
 * thickness, the tail hub's offset from the boom and the fin's thickness.
 */
const HUB_CAP: number = 0.15;

/** See `HUB_CAP`. */
const HUB_RADIUS: number = 0.15;

/** See `HUB_CAP`. */
const MAST_RADIUS: number = 0.07;

/** See `HUB_CAP`. */
const SKID_RADIUS: number = 0.04;

/** See `HUB_CAP`. */
const MAIN_CHORD: number = 0.254;

/** See `HUB_CAP`. */
const TAIL_CHORD: number = 0.1;

/** See `HUB_CAP`. */
const BLADE_THICKNESS: number = 0.03;

/** See `HUB_CAP`. */
const TAIL_HUB_OFFSET: number = 0.12;

/** See `HUB_CAP`. */
const FIN_THICKNESS: number = 0.05;

/** Colours: a white body, grey mast, hub and skids, dark blades. */
const BODY: string = "#efeee9";

/** See `BODY`. */
const TRIM: string = "#8e8f8b";

/** See `BODY`. */
const BLADE: string = "#34363a";
