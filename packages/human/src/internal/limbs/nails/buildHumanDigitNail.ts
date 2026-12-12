import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanNail,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanConicLoftCreate } from "../../conic/conic-loft/humanConicLoftCreate";
import type { IHumanDigitNailResult } from "./IHumanDigitNailResult";
import type { IHumanDigitNailRow } from "./IHumanDigitNailRow";
import type { IHumanDigitNailsParams } from "./IHumanDigitNailsParams";
import { buildHumanNail } from "./buildHumanNail";
import { humanNailNames } from "./humanNailNames";

/**
 * Construct one digit's nail unit from its placed conic-loft family, segment
 * frames, and injectable biometric/solver parameters.
 *
 * Mathematical and anatomical basis:
 * - Maps the distal segment frame into `(distal, dorsal)` coordinates per ISB
 *   phalanx convention (`hand`: `-Y` distal, `-X` dorsal; `foot`: `+X` distal,
 *   `+Y` dorsal).
 * - Lofts the distal digit skin once and caches a bilinear sampling grid of
 *   step `params.skinSampling.stationStepMm` by `2pi / params.skinSampling.phaseSamples`
 *   starting `params.skinSampling.beforeJointMm` proximal of the last joint.
 * - Delegates plate, bed, strip, and frame synthesis to `buildHumanNail` with
 *   lateral margin `3 * params.chordMm`, roll prior spread
 *   `params.rollPriorSpreadRad`, and `params.solver`.
 */
export function buildHumanDigitNail(
  family: IAutoMovieHumanConicLoft.IFamily,
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  params: IHumanDigitNailsParams,
): IHumanDigitNailResult {
  if (params.chordMm <= 0)
    throw new Error("digit nail builder requires positive chordMm");
  if (params.rollPriorSpreadRad <= 0)
    throw new Error("digit nail builder requires positive rollPriorSpreadRad");
  if (params.skinSampling.stationStepMm <= 0)
    throw new Error("digit nail builder requires positive stationStepMm");
  if (
    !Number.isInteger(params.skinSampling.phaseSamples) ||
    params.skinSampling.phaseSamples < 36
  )
    throw new Error(
      "digit nail builder requires an integer phaseSamples of at least 36",
    );
  if (params.skinSampling.beforeJointMm < 0)
    throw new Error("digit nail builder requires non-negative beforeJointMm");

  const row: IHumanDigitNailRow | undefined = params.rows.find(
    (r: IHumanDigitNailRow): boolean => r.digit === family.name,
  );
  if (row === undefined)
    throw new Error("nail params have no row for digit " + family.name);
  const frame: IAutoMovieHumanSegmentFrame | undefined = frames.get(
    row.segment,
  );
  if (frame === undefined)
    throw new Error("frames have no distal segment " + row.segment);

  function flip(a: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
    return [-a[0], -a[1], -a[2]];
  }
  const segment: IAutoMovieHumanNail.IFrame = row.hand
    ? {
        origin: frame.origin,
        distal: flip(frame.axes[1]),
        dorsal: flip(frame.axes[0]),
      }
    : {
        origin: frame.origin,
        distal: frame.axes[0],
        dorsal: frame.axes[1],
      };

  const from: number = family.knots[0]!;
  const to: number = family.knots.at(-1)!;
  const end: number = family.tips?.[1]?.tip ?? to;
  const centres: AutoMovieVector3Tuple[] = family.centres;
  let joint: number = 0;
  for (let k: number = 0; k + 2 < centres.length; ++k) {
    joint += Math.hypot(
      centres[k + 1]![0] - centres[k]![0],
      centres[k + 1]![1] - centres[k]![1],
      centres[k + 1]![2] - centres[k]![2],
    );
  }
  const first: number = Math.max(
    from,
    joint - params.skinSampling.beforeJointMm,
  );
  const count: number = Math.ceil(to - first) + 1;
  const loft: IAutoMovieViewLoft.IResult = humanConicLoftCreate(
    family,
    Array.from(
      { length: count },
      (_: unknown, i: number): number =>
        first + ((to - first) * i) / (count - 1),
    ),
  );
  if (loft.chain === null)
    throw new Error("digit " + family.name + " does not loft for its nail");
  const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;
  const { plate, bed }: { readonly plate: string; readonly bed: string } =
    humanNailNames(family.name);

  const phaseSamples: number = params.skinSampling.phaseSamples;
  const rows: number =
    Math.ceil((end - first) / params.skinSampling.stationStepMm) + 1;
  const pitch: number = (end - first) / (rows - 1);
  const net: AutoMovieVector3Tuple[][] = Array.from(
    { length: rows },
    (_: unknown, i: number): AutoMovieVector3Tuple[] => {
      const station: number = i === rows - 1 ? end : first + pitch * i;
      const at: (phase: number) => AutoMovieVector3Tuple =
        humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(chain, station));
      return Array.from(
        { length: phaseSamples },
        (_: unknown, j: number): AutoMovieVector3Tuple =>
          at((2 * Math.PI * j) / phaseSamples),
      );
    },
  );
  function point(station: number, phase: number): AutoMovieVector3Tuple {
    const a: number = Math.max(
      0,
      Math.min(rows - 1, (station - first) / pitch),
    );
    const i: number = Math.min(rows - 2, Math.floor(a));
    const turn: number = phase / (2 * Math.PI);
    const b: number = (turn - Math.floor(turn)) * phaseSamples;
    const j: number = Math.floor(b) % phaseSamples;
    const [s, t]: [number, number] = [a - i, b - Math.floor(b)];
    const [p, q, r, w]: AutoMovieVector3Tuple[] = [
      net[i]![j]!,
      net[i]![(j + 1) % phaseSamples]!,
      net[i + 1]![j]!,
      net[i + 1]![(j + 1) % phaseSamples]!,
    ];
    function blend(k: 0 | 1 | 2): number {
      return (
        (1 - s) * ((1 - t) * p[k] + t * q[k]) +
        s * ((1 - t) * r[k] + t * w[k])
      );
    }
    return [blend(0), blend(1), blend(2)];
  }

  return {
    row: { ...row },
    nail: buildHumanNail(
      plate,
      bed,
      segment,
      { point, first, tip: end },
      row.proportions,
      3 * params.chordMm,
      params.rollPriorSpreadRad,
      params.solver,
    ),
  };
}
