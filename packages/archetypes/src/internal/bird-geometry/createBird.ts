import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BIRD_BANDS } from "./BIRD_BANDS";
import { BIRD_UNITS } from "./BIRD_UNITS";

/** Build the standing bird with its wings spread on their four hinges. */
export function createBird(
  params: AutoMovieArchetypeBird.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBird.Affordance,
  AutoMovieArchetypeBird.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBird.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBird.Dimension>(
      "bird",
      BIRD_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeBird.Dimension, number>> =
    draw.dimensions(BIRD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length;
  const span: number = d.span;

  // Johnston's bones, scaled by the drawn length against the band's middle.
  const scale: number = length / LENGTH_MIDDLE;
  const humerus: number = HUMERUS * scale;
  const ulna: number = ULNA * scale;
  const tibiotarsus: number = TIBIOTARSUS * scale;
  const tarsus: number = TARSOMETATARSUS * scale;

  // The trunk: a capsule over the feet, its belly where half the
  // tibiotarsus leaves the feathers above the bare tarsus.
  const radius: number = TRUNK_RADIUS * length;
  const reach: number = TRUNK_REACH * length;
  const belly: number = tarsus + tibiotarsus / 2;
  const centre: number = belly + radius;

  // The head and bill ahead of the trunk, the tail behind it; the tail ends
  // where the bill tip lies `length` ahead.
  const head: number = HEAD_RADIUS * length;
  const headCentre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    centre + radius + NECK_RISE * length,
    reach + NECK_REACH * length,
  );
  const billTip: number = headCentre.z + head + BILL * length;
  const tailRoot: number = -reach - radius / 2;
  const tailTip: number = billTip - length;

  // The wings: the arm from shoulder to wrist is the humerus and ulna laid
  // straight, the hand spreads from the wrist to half the span, and the mean
  // chord is the span over the aspect ratio.
  const shoulderX: number = SHOULDER_INSET * radius;
  const shoulderY: number = centre + radius / 2;
  const shoulderZ: number = SHOULDER_AHEAD * length;
  const arm: number = humerus + ulna;
  const wrist: number = shoulderX + arm;
  if (span <= 2 * wrist)
    return refusedArchetypeConstruction([createArchetypeError({
      kind: "parameter",
      archetype: "bird",
      axis: "span",
      value: span,
      feasible: { kind: "range", minimum: 2 * wrist, maximum: BIRD_BANDS.span.maximum, unit: "m", open: "minimum" },
      reason: "the half-span must leave a positive hand wing beyond the posed wrist",
      fix: "increase the wingspan or use a shorter body",
    })]);
  const chord: number = span / ASPECT_RATIO;
  const armChord: number = ARM_CHORD * chord;
  const tipChord: number = TIP_CHORD * chord;
  const lead: number = shoulderZ + LEAD_SHARE * armChord;
  const thickness: number = WING_THICKNESS * length;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBird.Affordance,
    AutoMovieArchetypeBird.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "skin",
    acoustic: "soft",
    id: params.id,
    name: "bird",
    draw,
  });

  builder.rod(
    "trunk",
    radius,
    AutoMovieEngineVector3.create(0, centre, -reach),
    AutoMovieEngineVector3.create(0, centre, reach),
    { color: PLUMAGE },
  );
  builder.ball("breast", radius, AutoMovieEngineVector3.create(0, centre, reach), {
    color: PLUMAGE,
  });
  builder.ball("rump", radius, AutoMovieEngineVector3.create(0, centre, -reach), {
    color: PLUMAGE,
  });
  builder.rod(
    "neck",
    NECK_RADIUS * length,
    AutoMovieEngineVector3.create(0, centre + radius / 2, reach),
    headCentre,
    { color: HOOD },
  );
  builder.ball("head", head, headCentre, { color: HOOD });
  builder.rod(
    "bill",
    BILL_RADIUS * length,
    AutoMovieEngineVector3.create(0, headCentre.y, headCentre.z + head * 0.8),
    AutoMovieEngineVector3.create(0, headCentre.y, billTip),
    { color: HORN },
  );
  builder.box(
    "tail",
    AutoMovieEngineVector3.create(TAIL_WIDTH * length, thickness, tailRoot - tailTip),
    AutoMovieEngineVector3.create(0, centre, (tailRoot + tailTip) / 2),
    { color: PLUMAGE },
  );

  for (const side of SIDES) {
    const x: number = side === "left" ? 1 : -1;
    const legX: number = x * LEG_INSET * radius;
    const legRadius: number = LEG_RADIUS * length;
    const toe: number = MIDDLE_TOE * scale;
    const foot: IAutoMovieVector3 = { x: legX, y: legRadius, z: 0 };
    const hock: IAutoMovieVector3 = {
      x: legX,
      y: foot.y + tarsus * Math.cos(TARSUS_SLOPE),
      z: -tarsus * Math.sin(TARSUS_SLOPE),
    };
    const knee: IAutoMovieVector3 = {
      x: legX,
      y: hock.y + tibiotarsus * Math.cos(TIBIA_SLOPE),
      z: hock.z + tibiotarsus * Math.sin(TIBIA_SLOPE),
    };
    builder.rod(
      `${side}-tibiotarsus`,
      legRadius,
      knee,
      hock,
      { color: SKIN },
    );
    builder.rod(
      `${side}-tarsometatarsus`,
      legRadius,
      hock,
      foot,
      { color: SKIN },
    );
    builder.box(
      `${side}-toes`,
      { x: 2 * legRadius, y: legRadius, z: toe },
      { x: legX, y: legRadius / 2, z: toe / 2 },
      { color: SKIN },
    );
    const joints: readonly [
      AutoMovieArchetypeBird.Leg,
      IAutoMovieVector3,
      string,
      AutoMovieArchetypeBird.Leg | null,
    ][] = [
      [`${side}Knee`, knee, `${side}-tibiotarsus`, null],
      [`${side}Hock`, hock, `${side}-tarsometatarsus`, `${side}Knee`],
      [`${side}Foot`, foot, `${side}-toes`, `${side}Hock`],
    ];
    for (const [id, at, part, parent] of joints)
      builder.affordance({
        id,
        kind: "hinge",
        frame: AutoMovieArchetypeFrame.facing(
          at,
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
        ),
        extent: null,
        travel: STROKE,
        reverse: STROKE,
        parts: [part],
        ...(parent === null ? {} : { rides: parent }),
      });

    // The arm wing behind its leading edge along the bones.
    builder.box(
      `${side}-arm-wing`,
      AutoMovieEngineVector3.create(arm, thickness, armChord),
      AutoMovieEngineVector3.create(
        x * (shoulderX + arm / 2),
        shoulderY,
        lead - armChord / 2,
      ),
      { color: PLUMAGE },
    );
    // The hand wing, tapering from the arm's chord at the wrist to the tip's,
    // one thickness under the arm wing, as the primaries tuck beneath the
    // secondaries: a swept hand slides under the arm instead of through it.
    const handY: number = shoulderY - thickness;
    const outline: readonly (readonly [number, number])[] = [
      [wrist, lead],
      [span / 2, shoulderZ],
      [span / 2, shoulderZ - tipChord],
      [wrist, lead - armChord],
    ];
    builder.convex(
      `${side}-hand-wing`,
      [1, -1].flatMap((face: number): IAutoMovieVector3[] =>
        outline.map(
          ([across, along]: readonly [number, number]): IAutoMovieVector3 =>
            AutoMovieEngineVector3.create(
              x * across,
              handY + (face * thickness) / 2,
              along,
            ),
        ),
      ),
      undefined,
      { color: PRIMARIES },
    );

    builder.affordance({
      id: `${side}Shoulder`,
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x * shoulderX, shoulderY, shoulderZ),
        AutoMovieEngineVector3.create(0, 0, x),
        AutoMovieEngineVector3.create(x, 0, 0),
      ),
      extent: null,
      travel: STROKE,
      reverse: STROKE,
      parts: [`${side}-arm-wing`],
    });
    builder.affordance({
      id: `${side}Wrist`,
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x * wrist, shoulderY, shoulderZ),
        AutoMovieEngineVector3.create(0, x, 0),
        AutoMovieEngineVector3.create(x, 0, 0),
      ),
      extent: null,
      travel: TUCK,
      rides: `${side}Shoulder`,
      parts: [`${side}-hand-wing`],
    });
  }
  return { success: true, value: builder.build(d.mass) };
}

/** The wings, each mirrored across the body's midline. */
const SIDES = ["left", "right"] as const;

/** The middle of the length band, where Johnston's mean bird is placed. */
const LENGTH_MIDDLE: number = (BIRD_BANDS.length.minimum + BIRD_BANDS.length.maximum) / 2;

/**
 * Mean adult male rock pigeon bone lengths, metres: Johnston (1990), Variation
 * in size and shape in pigeons, Columba livia, Wilson Bulletin 102:213-225,
 * table 2 (105 males)
 * (https://sora.unm.edu/sites/default/files/journals/wilson/v102n02/p0213-p0225.pdf).
 */
const HUMERUS: number = 0.0454;

/** See `HUMERUS`. */
const ULNA: number = 0.0549;

/** See `HUMERUS`. */
const TIBIOTARSUS: number = 0.0581;

/** See `HUMERUS`. */
const TARSOMETATARSUS: number = 0.0317;

/**
 * Middle toe, metres. The midpoint of the two Archangel pigeons in Cole
 * and Hollander (1950), The American Naturalist 84:275–307, table IV
 * (https://www.jstor.org/stable/2458113).
 */
const MIDDLE_TOE: number = 0.029;

/**
 * The authored standing silhouette's tarsus angle from vertical, radians.
 * The ankle sits behind the toe, with the concealed knee ahead of the ankle.
 * The bone lengths are independent of this selected rest posture.
 */
const TARSUS_SLOPE: number = Math.PI / 8;

/** The corresponding tibiotarsus angle of the standing silhouette. */
const TIBIA_SLOPE: number = Math.PI / 6;

/**
 * The rock pigeon's aspect ratio, span squared over wing area: 0.647 m and
 * 0.064 m^2 in Pennycuick (1990), Predicting wingbeat frequency and
 * wavelength of birds, J. Exp. Biol. 150:171-185 (DOI
 * 10.1242/jeb.150.1.171).
 */
const ASPECT_RATIO: number = (0.647 * 0.647) / 0.064;

/**
 * Drawing shares of the length, read off a standing pigeon's side profile;
 * provisional, no measurement supports them: the trunk's radius and the
 * half-length between its end balls, the neck's rise and reach ahead of the
 * breast, the head's radius and the bill's reach beyond it, the tail's width,
 * the wing's thickness and the shoulder's place ahead of the trunk's middle.
 */
const TRUNK_RADIUS: number = 0.1;

/** See `TRUNK_RADIUS`. */
const TRUNK_REACH: number = 0.21;

/** See `TRUNK_RADIUS`. */
const NECK_RISE: number = 0.1;

/** See `TRUNK_RADIUS`. */
const NECK_REACH: number = 0.08;

/** See `TRUNK_RADIUS`. */
const NECK_RADIUS: number = 0.045;

/** See `TRUNK_RADIUS`. */
const HEAD_RADIUS: number = 0.07;

/** See `TRUNK_RADIUS`. */
const BILL: number = 0.07;

/** See `TRUNK_RADIUS`. */
const BILL_RADIUS: number = 0.012;

/** See `TRUNK_RADIUS`. */
const TAIL_WIDTH: number = 0.22;

/** See `TRUNK_RADIUS`. */
const WING_THICKNESS: number = 0.012;

/** See `TRUNK_RADIUS`. */
const SHOULDER_AHEAD: number = 0.12;

/** See `TRUNK_RADIUS`. */
const LEG_RADIUS: number = 0.012;

/**
 * Shares of the trunk's radius, provisional: the shoulder's and the leg's
 * distance from the midline.
 */
const SHOULDER_INSET: number = 0.7;

/** See `SHOULDER_INSET`. */
const LEG_INSET: number = 0.25;

/**
 * Shares of the mean chord, provisional: the arm wing's chord, the tip's, and
 * the share of the arm's chord ahead of the bone line.
 */
const ARM_CHORD: number = 1.15;

/** See `ARM_CHORD`. */
const TIP_CHORD: number = 0.45;

/** See `ARM_CHORD`. */
const LEAD_SHARE: number = 0.15;

/**
 * Degrees each shoulder travels either way: the wing from straight down to
 * straight up, the widest a drawn stroke reaches.
 */
const STROKE: number = 90;

/** Degrees a wrist sweeps its hand back: laid along the body, tucked. */
const TUCK: number = 90;

/** Colours: a feral pigeon's grey plumage, its darker hood and primaries, horn and skin. */
const PLUMAGE: string = "#8f949e";

/** See `PLUMAGE`. */
const HOOD: string = "#5f6774";

/** See `PLUMAGE`. */
const PRIMARIES: string = "#4a4f58";

/** See `PLUMAGE`. */
const HORN: string = "#3b3936";

/** See `PLUMAGE`. */
const SKIN: string = "#b5605a";
