import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeInsect } from "../../animals/AutoMovieArchetypeInsect";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { INSECT_BANDS } from "./INSECT_BANDS";
import { INSECT_UNITS } from "./INSECT_UNITS";

/** Build the standing honey bee with its wings spread at mid-stroke. */
export function createInsect(
  params: AutoMovieArchetypeInsect.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeInsect.Affordance,
  AutoMovieArchetypeInsect.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeInsect.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeInsect.Dimension>(
      "insect",
      INSECT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeInsect.Dimension, number>> =
    draw.dimensions(INSECT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length;
  const axis: number = (ABDOMEN + CLEARANCE) * length;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeInsect.Affordance,
    AutoMovieArchetypeInsect.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "skin",
    acoustic: "soft",
    id: params.id,
    name: "insect",
    draw,
  });

  // The head at the front of the length, the thorax behind it and the
  // abdomen tapering to the sting at the back of the length.
  const head: number = HEAD * length;
  builder.ball("head", head, AutoMovieEngineVector3.create(0, axis, length / 2 - head), {
    color: DARK,
  });
  const thorax: number = THORAX * length;
  const middle: number = THORAX_AT * length;
  builder.ball("thorax", thorax, AutoMovieEngineVector3.create(0, axis, middle), {
    color: DARK,
  });
  builder.convex(
    "abdomen",
    ABDOMEN_RINGS.flatMap(([z, radius]: readonly [number, number]): IAutoMovieVector3[] =>
      Array.from({ length: 8 }, (_: unknown, j: number): IAutoMovieVector3 => {
        const angle: number = (j * Math.PI) / 4;
        return AutoMovieEngineVector3.create(
          radius * length * Math.cos(angle),
          axis + radius * length * Math.sin(angle),
          z * length,
        );
      }),
    ),
    undefined,
    { color: AMBER },
  );

  // Three legs a side from under the thorax, each bent at its knee to a foot
  // on the ground; the elbowed antennae reach up and ahead from the head.
  for (const [side, x] of SIDES) {
    LEGS.forEach(([root, foot]: readonly [number, number], k: number): void => {
      const hip: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        x * HIP_OUT * length,
        axis - HIP_DOWN * length,
        middle + root * length,
      );
      const toe: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        x * FOOT_OUT * length,
        0,
        middle + foot * length,
      );
      const knee: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        x * KNEE_OUT * length,
        axis,
        (hip.z + toe.z) / 2,
      );
      builder.rod(`${side}-leg-${k}-femur`, LEG_RADIUS * length, hip, knee, {
        color: DARK,
      });
      builder.rod(`${side}-leg-${k}-tibia`, LEG_RADIUS * length, knee, toe, {
        color: DARK,
      });
    });
    builder.rod(
      `${side}-antenna`,
      ANTENNA_RADIUS * length,
      AutoMovieEngineVector3.create(
        x * ANTENNA_ROOT * length,
        axis + ANTENNA_ROOT * length,
        length / 2 - head / 2,
      ),
      AutoMovieEngineVector3.create(
        x * ANTENNA_TIP[0] * length,
        axis + ANTENNA_TIP[1] * length,
        ANTENNA_TIP[2] * length,
      ),
      { color: DARK },
    );
  }

  // Each side's forewing and hindwing, coupled in flight, spread level at
  // mid-stroke on one hinge about the vertical at the wing's root.
  const wingY: number = axis + WING_HEIGHT * thorax;
  const fore: number = FOREWING * length;
  const chord: number = CHORD * fore;
  const rootZ: number = middle + WING_ROOT * length;
  for (const [side, x] of SIDES) {
    const rootX: number = x * WING_INSET * length;
    builder.convex(
      `${side}-forewing`,
      plate(
        [
          [0, LEAD * chord],
          [fore, TIP_LEAD * chord],
          [TIP_BACK * fore, -TIP_TRAIL * chord],
          [0, -TRAIL * chord],
        ],
        rootX,
        x,
        wingY,
        rootZ,
        WING_THICKNESS * length,
      ),
      undefined,
      { color: WING, opacity: WING_OPACITY },
    );
    const hind: number = HINDWING * fore;
    const hindChord: number = HIND_CHORD * chord;
    builder.convex(
      `${side}-hindwing`,
      plate(
        [
          [0, -TRAIL * chord],
          [hind, -TRAIL * chord - TIP_LEAD * hindChord],
          [TIP_BACK * hind, -TRAIL * chord - hindChord],
          [0, -TRAIL * chord - hindChord],
        ],
        rootX,
        x,
        wingY - WING_THICKNESS * length,
        rootZ,
        WING_THICKNESS * length,
      ),
      undefined,
      { color: WING, opacity: WING_OPACITY },
    );
    builder.affordance({
      id: `${side}Wing`,
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(rootX, wingY, rootZ),
        AutoMovieEngineVector3.create(0, x, 0),
        AutoMovieEngineVector3.create(x, 0, 0),
      ),
      extent: null,
      travel: FOLD,
      reverse: STROKE / 2,
      parts: [`${side}-forewing`, `${side}-hindwing`],
    });
  }

  return { success: true, value: builder.build(d.mass) };
}

/**
 * A wing's outline, spanwise out from the root and chordwise ahead, laid
 * level at the root and thickened downward.
 *
 * @param outline The outline's corners: out from the root, ahead of it.
 * @param rootX The root's `X`.
 * @param out `1` for a wing spreading to `+X`, `-1` to `-X`.
 * @param y The wing's upper face.
 * @param rootZ The root's `Z`.
 * @param thickness The plate's thickness.
 * @returns The plate cell's corners.
 */
function plate(
  outline: readonly (readonly [number, number])[],
  rootX: number,
  out: number,
  y: number,
  rootZ: number,
  thickness: number,
): IAutoMovieVector3[] {
  return [0, -thickness].flatMap((down: number): IAutoMovieVector3[] =>
    outline.map(
      ([span, ahead]: readonly [number, number]): IAutoMovieVector3 =>
        AutoMovieEngineVector3.create(rootX + out * span, y + down, rootZ + ahead),
    ),
  );
}

/** The two sides, left at +X. */
const SIDES = [
  ["left", 1],
  ["right", -1],
] as const;

/**
 * Degrees the wings sweep at the root: a quarter-turn back folds them over
 * the abdomen at rest, and the stroke spans 90 degrees about mid-stroke, a
 * hovering honey bee's amplitude (Altshuler et al. 2005, PNAS 102:18213,
 * DOI 10.1073/pnas.0506590102).
 */
const FOLD: number = 90;

/** See `FOLD`. */
const STROKE: number = 90;

/**
 * Shares of the body length, provisional, read off a worker's outline: the
 * abdomen's greatest radius and its clearance over the ground standing, the
 * head's and thorax's radii, and the thorax's centre ahead of the middle.
 */
const ABDOMEN: number = 0.17;

/** See `ABDOMEN`. */
const CLEARANCE: number = 0.1;

/** See `ABDOMEN`. */
const HEAD: number = 0.13;

/** See `ABDOMEN`. */
const THORAX: number = 0.16;

/** See `ABDOMEN`. */
const THORAX_AT: number = 0.16;

/**
 * The abdomen's rings, provisional, as shares of the body length: each
 * ring's place along the body and its radius, from the waist to the sting.
 */
const ABDOMEN_RINGS = [
  [0.02, 0.11],
  [-0.18, ABDOMEN],
  [-0.5, 0.03],
] as const;

/**
 * The legs, provisional, as shares of the body length: each pair's hip and
 * foot along the body from the thorax's centre, fore to hind, and the hips',
 * knees' and feet's spread from the midline, the hips' drop under the axis
 * and a leg's radius.
 */
const LEGS = [
  [0.07, 0.22],
  [0, 0.02],
  [-0.07, -0.3],
] as const;

/** See `LEGS`. */
const HIP_OUT: number = 0.06;

/** See `LEGS`. */
const HIP_DOWN: number = 0.1;

/** See `LEGS`. */
const KNEE_OUT: number = 0.22;

/** See `LEGS`. */
const FOOT_OUT: number = 0.32;

/** See `LEGS`. */
const LEG_RADIUS: number = 0.012;

/**
 * The antennae, provisional, as shares of the body length: the root's offset
 * from the head's centre line, the tip's place across, up and along, and the
 * radius.
 */
const ANTENNA_ROOT: number = 0.04;

/** See `ANTENNA_ROOT`. */
const ANTENNA_TIP = [0.12, 0.25, 0.62] as const;

/** See `ANTENNA_ROOT`. */
const ANTENNA_RADIUS: number = 0.008;

/**
 * The wings, provisional: the forewing's length as a share of the body's,
 * the hindwing's as a share of the forewing's, the chords as shares of the
 * forewing's length and of its chord, the outline's corners as shares of the
 * chord and span, the root's place on the thorax, the plate's thickness as
 * a share of the body length and its opacity.
 */
const FOREWING: number = 0.75;

/** See `FOREWING`. */
const HINDWING: number = 0.7;

/** See `FOREWING`. */
const CHORD: number = 0.3;

/** See `FOREWING`. */
const HIND_CHORD: number = 0.6;

/** See `FOREWING`. */
const LEAD: number = 0.3;

/** See `FOREWING`. */
const TRAIL: number = 0.5;

/** See `FOREWING`. */
const TIP_LEAD: number = 0.05;

/** See `FOREWING`. */
const TIP_TRAIL: number = 0.35;

/** See `FOREWING`. */
const TIP_BACK: number = 0.9;

/** See `FOREWING`. */
const WING_INSET: number = 0.08;

/** See `FOREWING`. */
const WING_ROOT: number = 0.04;

/** See `FOREWING`. */
const WING_HEIGHT: number = 0.8;

/** See `FOREWING`. */
const WING_THICKNESS: number = 0.004;

/** See `FOREWING`. */
const WING_OPACITY: number = 0.35;

/** Colours: a worker's dark head, thorax and legs, amber abdomen and clear wings. */
const DARK: string = "#3a2a1c";

/** See `DARK`. */
const AMBER: string = "#b8862f";

/** See `DARK`. */
const WING: string = "#dfe9ee";
