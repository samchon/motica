import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineViewLoft,
} from "@automovie/engine";
import type {
  IAutoMovieHumanConicLoft,
  IAutoMovieLoftRelief,
  IAutoMovieViewLoft,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_LOFT_STATIONS_BODY_PITCH_MM } from "../../loft-sampling/loft-stations/HUMAN_LOFT_STATIONS_BODY_PITCH_MM";

/**
 * Apply the existing phase-turn density rule to the actual original part. The
 * supplied stations are regular wall rings, including cap starts and
 * excluding collapsed poles/cap interiors. All emitted cap layers remain in
 * the supplied part's own stations.
 *
 * @evidence contracts/development/implementation.md#principled-implementation Reuses the existing native loft/spacing owner on the supplied source, with the caller's pitch/phase/turn and real relief windows; scalar source generation is separate from mesh density.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure The ordinary and invocation-owned part factories call this one existing sampling rule.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts A sampling request never replaces the source's scalar controls; a failed spacing loft retains the original part as the existing rule does, leaving actual admission to its consumer.
 * @evidence contracts/development/common.md#meaningful-documentation Names scalar-source separation and the actual caller sampling inputs.
 * @evidence contracts/development/implementation.md#efficient-algorithms Retains spaced's station-by-phase cost only when turn spacing is requested; the ordinary path returns immediately.
 * @evidence contracts/development/implementation.md#reuse-equivalent-work Both original and native-generated sources share the same phase-density implementation.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources The temporary raw chain belongs to this synchronous sampling call and only its bounded phase list survives with the part.
 */
export function humanConicLoftSampled(
  family: Pick<
    IAutoMovieHumanConicLoft.IFamily,
    "turn" | "pitch" | "phase" | "reliefs"
  >,
  made: IAutoMovieViewPart,
  stations: readonly number[],
): IAutoMovieViewPart {
  if (family.turn === undefined) return made;

  // Phases spaced by turn: read on the part's own lofted chain, whose phase is its sections' B-spline parameter, not their conics' polar
  // angle. Read on the conics, the phases of a flat section 40 by 5 mm clustered where its conics turn and its rings still turned by
  // 0.46 rad between two of them, against 0.1 asked.
  const loft: IAutoMovieViewLoft.IResult = AutoMovieEngineViewLoft.create(made);
  if (loft.chain === null) return made;
  const finest: number = Math.min(
    family.phase ?? Infinity,
    ...(family.reliefs ?? []).map(
      (relief: IAutoMovieLoftRelief): number =>
        (relief.phases.end - relief.phases.start) / (relief.columns - 3),
    ),
  );
  const phases: number[] = spaced(
    loft.chain,
    stations,
    family.pitch ?? HUMAN_LOFT_STATIONS_BODY_PITCH_MM,
    family.turn,
    finest,
  );
  return { ...made, samples: phases.length, phases };
}

/** Phases round a ring that `spaced` reads its length and turn on. */
const SPACING_SAMPLES: number = 1024;

/**
 * A part's ring phases spaced by its rings' length and turn (`IFamily.turn`).
 *
 * Every station's ring of the lofted chain is read at `SPACING_SAMPLES`
 * phases. Over each step between two of them the density is the largest any
 * ring asks for: its chord over `pitch`, its turn there over `turn`, or the
 * step over `finest`, the finest relief net's column. The phases stand at
 * equal shares of that density's integral from phase 0, a multiple of 8 of
 * them and at least 48, as the uniform rule's count is.
 *
 * @param chain The part lofted on uniform phases.
 * @param stations The stations its fields own, mm.
 * @param pitch Largest distance between neighbouring phases, mm.
 * @param turn Largest turn between neighbouring phases, radians.
 * @param finest Finest relief net's column, radians.
 */
function spaced(
  chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]>,
  stations: readonly number[],
  pitch: number,
  turn: number,
  finest: number,
): number[] {
  const step: number = (2 * Math.PI) / SPACING_SAMPLES;
  const density: number[] = new Array<number>(SPACING_SAMPLES).fill(
    step / finest,
  );
  function unit(a: readonly number[], b: readonly number[]): number[] {
    const d: number[] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const l: number = Math.hypot(d[0]!, d[1]!, d[2]!);
    return d.map((x: number): number => x / l);
  }
  for (const s of stations) {
    const at: (t: number) => number[] = humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(
      chain,
      s,
    ));
    const ring: number[][] = Array.from(
      { length: SPACING_SAMPLES },
      (_: unknown, j: number): number[] => at(j * step),
    );
    if (
      ring.some((p: number[]): boolean =>
        p.some((x: number): boolean => Math.abs(x) === Infinity),
      )
    )
      continue;
    // Over the step from sample j to j + 1: its chord, and the larger of the turns at its two ends.
    const turns: number[] = ring.map((b: number[], j: number): number => {
      const [u, w]: number[][] = [
        unit(ring[(j + SPACING_SAMPLES - 1) % SPACING_SAMPLES]!, b),
        unit(b, ring[(j + 1) % SPACING_SAMPLES]!),
      ];
      return Math.acos(
        Math.max(
          -1,
          Math.min(1, u[0]! * w[0]! + u[1]! * w[1]! + u[2]! * w[2]!),
        ),
      );
    });
    for (let j: number = 0; j < SPACING_SAMPLES; ++j) {
      const [b, c]: number[][] = [ring[j]!, ring[(j + 1) % SPACING_SAMPLES]!];
      const chord: number = Math.hypot(
        c[0]! - b[0]!,
        c[1]! - b[1]!,
        c[2]! - b[2]!,
      );
      density[j] = Math.max(
        density[j]!,
        chord / pitch,
        Math.max(turns[j]!, turns[(j + 1) % SPACING_SAMPLES]!) / turn,
      );
    }
  }
  const total: number = density.reduce(
    (sum: number, x: number): number => sum + x,
    0,
  );
  const count: number = Math.max(48, 8 * Math.ceil(total / 8));
  const phases: number[] = [];
  let below: number = 0;
  for (
    let j: number = 0, k: number = 0;
    j < SPACING_SAMPLES && k < count;
    ++j
  ) {
    // The phases whose share of the integral falls in this step, read linearly within it.
    while (k < count && (total * k) / count <= below + density[j]! + 1e-12) {
      phases.push((j + ((total * k) / count - below) / density[j]!) * step);
      ++k;
    }
    below += density[j]!;
  }
  return phases;
}
