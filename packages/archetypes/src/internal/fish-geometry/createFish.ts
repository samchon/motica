import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeFish } from "../../animals/AutoMovieArchetypeFish";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IChainJoint } from "../chain-body/IChainJoint";
import { addChainHinges } from "../chain-body/addChainHinges";
import { FISH_BANDS } from "./FISH_BANDS";
import { FISH_SEGMENTS } from "./FISH_SEGMENTS";
import { FISH_UNITS } from "./FISH_UNITS";

/** Build the straight fish on its chain of hinges. */
export function createFish(
  params: AutoMovieArchetypeFish.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFish.Affordance,
  AutoMovieArchetypeFish.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFish.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeFish.Dimension>(
      "fish",
      FISH_UNITS,
      seed,
      params,
      errors,
    );
  const { length } = draw.dimensions(FISH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const count: number = FISH_SEGMENTS;
  const step: number = (PEDUNCLE * length) / count;
  const depth: number = (DEPTH * length) / 2;
  const width: number = (WIDTH * length) / 2;
  const axis: number = depth;
  const fin: number = FIN_THICKNESS * length;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFish.Affordance,
    AutoMovieArchetypeFish.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "skin",
    acoustic: "soft",
    id: params.id,
    name: "fish",
    draw,
  });

  // An eight-sided ring at each joint, its half-depth and half-width the
  // body's at that share of the length.
  const rings: IAutoMovieVector3[][] = [];
  const halves: [number, number][] = [];
  for (let k: number = 0; k <= count; k++) {
    const share: number = profile(k / count);
    const h: number = depth * share;
    const w: number = width * share;
    halves.push([h, w]);
    rings.push(
      Array.from({ length: 8 }, (_, j: number): IAutoMovieVector3 => {
        const angle: number = (j * Math.PI) / 4;
        return AutoMovieEngineVector3.create(
          w * Math.cos(angle),
          axis + h * Math.sin(angle),
          -k * step,
        );
      }),
    );
  }
  const carried: string[][] = Array.from({ length: count }, (): string[] => []);
  for (let i: number = 0; i < count; i++) {
    builder.convex(`segment-${i}`, [...rings[i]!, ...rings[i + 1]!], undefined, {
      color: i === 0 ? HEAD : FLANK,
    });
    carried[i]!.push(`segment-${i}`);
  }

  // The dorsal fin over the link at its share of the body.
  const dorsal: number = Math.floor(DORSAL * count);
  const [dorsalDepth] = halves[dorsal]!;
  builder.convex(
    "dorsal-fin",
    thin(
      [
        [-dorsal * step, axis + dorsalDepth],
        [-(dorsal + 1) * step, axis + halves[dorsal + 1]![0]],
        [-(dorsal + 0.3) * step, axis + dorsalDepth + FIN_HEIGHT * length],
      ],
      fin,
    ),
    undefined,
    { color: FIN },
  );
  carried[dorsal]!.push("dorsal-fin");

  // The caudal fin from the peduncle to the tail's tip, on the last link.
  const [peduncle] = halves[count]!;
  const spread: number = (CAUDAL_SPREAD * length) / 2;
  builder.convex(
    "caudal-fin",
    thin(
      [
        [-count * step, axis + peduncle],
        [-length, axis + spread],
        [-length, axis - spread],
        [-count * step, axis - peduncle],
      ],
      fin,
    ),
    undefined,
    { color: FIN },
  );
  carried[count - 1]!.push("caudal-fin");

  // The pectoral fins behind the gills, on the head.
  const [gillDepth, gillWidth] = halves[1]!;
  for (const x of [1, -1]) {
    const root: number = x * gillWidth;
    const low: number = axis - gillDepth / 2;
    builder.convex(
      `${x === 1 ? "left" : "right"}-pectoral-fin`,
      [0, fin].flatMap((lift: number): IAutoMovieVector3[] => [
        AutoMovieEngineVector3.create(root, low + lift, -step),
        AutoMovieEngineVector3.create(root, low + lift, -step - PECTORAL * length),
        AutoMovieEngineVector3.create(
          root + x * PECTORAL * length,
          low - gillDepth / 2 + lift,
          -step - PECTORAL * length,
        ),
      ]),
      undefined,
      { color: FIN },
    );
  }

  const chain: IChainJoint<AutoMovieArchetypeFish.Affordance>[] = [];
  for (let i: number = 1; i < count; i++)
    chain.push({
      id: `segment${i}`,
      at: AutoMovieEngineVector3.create(0, axis, -i * step),
      parts: carried[i]!,
    });
  addChainHinges(builder, chain, BEND);

  // FishBase's length-weight relation: grams from total length in cm.
  const grams: number = WEIGHT_A * (length * 100) ** WEIGHT_B;
  return { success: true, value: builder.build(draw.derive("mass", grams / 1000)) };
}

/**
 * A fin's outline in the body's midplane (`Z`, `Y`), thickened across `X`.
 *
 * @param outline The outline's corners.
 * @param thickness Metres across.
 * @returns The fin cell's corners.
 */
function thin(
  outline: readonly (readonly [number, number])[],
  thickness: number,
): IAutoMovieVector3[] {
  return [thickness / 2, -thickness / 2].flatMap((x: number): IAutoMovieVector3[] =>
    outline.map(
      ([z, y]: readonly [number, number]): IAutoMovieVector3 =>
        AutoMovieEngineVector3.create(x, y, z),
    ),
  );
}

/**
 * The body's depth and width at a share of the way from snout to caudal
 * peduncle, of their greatest: a narrow snout, the deepest body a third of the
 * way back, and the peduncle narrowing to the tail. Provisional shares read
 * off a trout's outline; no measurement supports them.
 *
 * @param share Snout 0 to peduncle 1.
 * @returns The share of the greatest depth and width.
 */
function profile(share: number): number {
  if (share <= DEEPEST)
    return SNOUT + ((1 - SNOUT) * share) / DEEPEST;
  return 1 - ((1 - NARROW) * (share - DEEPEST)) / (1 - DEEPEST);
}

/**
 * FishBase's Bayesian length-weight relation for Oncorhynchus mykiss, `W = a
 * L^b` with `W` in grams and `L` total length in centimetres: a 0.00933, b
 * 3.03 (https://fishbase.se/summary/239).
 */
const WEIGHT_A: number = 0.00933;

/** See `WEIGHT_A`. */
const WEIGHT_B: number = 3.03;

/**
 * Shares of the total length, provisional, read off a trout's outline: the
 * caudal peduncle's distance from the snout, the body's greatest depth and
 * width, the caudal fin's spread, the dorsal fin's height, a pectoral fin's
 * length and a fin's thickness.
 */
const PEDUNCLE: number = 0.85;

/** See `PEDUNCLE`. */
const DEPTH: number = 0.22;

/** See `PEDUNCLE`. */
const WIDTH: number = 0.12;

/** See `PEDUNCLE`. */
const CAUDAL_SPREAD: number = 0.24;

/** See `PEDUNCLE`. */
const FIN_HEIGHT: number = 0.08;

/** See `PEDUNCLE`. */
const PECTORAL: number = 0.08;

/** See `PEDUNCLE`. */
const FIN_THICKNESS: number = 0.006;

/** Shares of the profile, provisional: snout, deepest point, peduncle. */
const SNOUT: number = 0.3;

/** See `SNOUT`. */
const DEEPEST: number = 0.35;

/** See `SNOUT`. */
const NARROW: number = 0.35;

/** The dorsal fin's place, share of the body from the snout, provisional. */
const DORSAL: number = 0.4;

/**
 * Degrees each hinge bends either way; the five hinges bent this far curl the
 * body past a half turn, as a startled fish's C-start does.
 */
const BEND: number = 45;

/** Colours: a rainbow trout's olive head and back, silver flank and fins. */
const HEAD: string = "#6f7a52";

/** See `HEAD`. */
const FLANK: string = "#a7a98f";

/** See `HEAD`. */
const FIN: string = "#8b7f6a";
