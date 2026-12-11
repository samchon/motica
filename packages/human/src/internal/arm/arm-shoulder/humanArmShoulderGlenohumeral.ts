import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanBranchSplit,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_ARM_BONES_ACROMION } from "../arm-bones/HUMAN_ARM_BONES_ACROMION";

/**
 * The glenohumeral centre of a side, world millimetres.
 *
 * @param calibration Calibration holding the `upper` chain and its event.
 * @param acromionRadiale Acromion-radiale length, mm.
 */
export function humanArmShoulderGlenohumeral(
  calibration: IAutoMovieHumanBodyCalibration,
  side: "left" | "right",
  acromionRadiale: number,
): AutoMovieVector3Tuple {
  const upper: IAutoMovieLoftChain = calibration.chains.find(
    (c: IAutoMovieLoftChain): boolean => c.name === "upper",
  )!;
  const s: number = side === "left" ? 1 : -1;
  const lo: number = upper.layers[0]!.y;
  const hi: number = upper.layers[upper.layers.length - 1]!.y;
  const radius: number = rootRadius(upper, calibration, side);
  const below: number = HUMAN_ARM_BONES_ACROMION * acromionRadiale;
  function deltoid(y: number): AutoMovieVector3Tuple {
    const cap: AutoMovieVector3Tuple[] = humanCalibratedValue(AutoMovieEngineLoftChain.ring(
      upper,
      Math.min(hi, Math.max(lo, y)),
      PHASES,
    )).filter((p: AutoMovieVector3Tuple): boolean => s * p[2] > 0);
    const lateral: number = Math.max(
      ...cap.map((p: AutoMovieVector3Tuple): number => s * p[2]),
    );
    const xs: number[] = cap
      .filter(
        (p: AutoMovieVector3Tuple): boolean => s * p[2] > lateral - radius,
      )
      .map((p: AutoMovieVector3Tuple): number => p[0]);
    return [
      xs.reduce((a: number, b: number): number => a + b, 0) / xs.length,
      y,
      s * (lateral - radius),
    ];
  }

  // The point the vertical through the centre leaves the shoulders' skin:
  // the highest section holding it.
  function top(x: number, z: number, from: number): number {
    let a: number = Math.max(lo, from);
    let b: number = hi;
    if (!inside(humanCalibratedValue(AutoMovieEngineLoftChain.ring(upper, a, PHASES)), x, z)) return a;
    for (let i: number = 0; i < STEPS; i++) {
      const m: number = (a + b) / 2;
      if (inside(humanCalibratedValue(AutoMovieEngineLoftChain.ring(upper, m, PHASES)), x, z)) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }

  // The centre's height and its place across the body settle in turns:
  // each moves the other by a share of its own change.
  let y: number = (lo + hi) / 2;
  for (let pass: number = 0; pass < PASSES; pass++) {
    const p: AutoMovieVector3Tuple = deltoid(y);
    y = top(p[0], p[2], lo) - below;
  }
  return deltoid(y);
}

/**
 * Phases sampling a section.
 */
const PHASES: number[] = Array.from(
  { length: 192 },
  (_: unknown, i: number): number => (2 * Math.PI * i) / 192,
);

/**
 * Bisections of a height.
 */
const STEPS: number = 30;

/**
 * Turns between the centre's height and its place.
 */
const PASSES: number = 6;

/**
 * Samples of the arm's arc of the shoulder ring.
 */
const RING: number = 512;

/**
 * Whether `(x, z)` lies inside a section's outline in the level plane.
 */
function inside(
  ring: readonly AutoMovieVector3Tuple[],
  x: number,
  z: number,
): boolean {
  let odd: boolean = false;
  for (
    let i: number = 0, j: number = ring.length - 1;
    i < ring.length;
    j = i++
  ) {
    const a: AutoMovieVector3Tuple = ring[i]!;
    const b: AutoMovieVector3Tuple = ring[j]!;
    if (
      a[2] > z !== b[2] > z &&
      x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]
    )
      odd = !odd;
  }
  return odd;
}

/**
 * Girth radius of the arm's root: its arc of the shoulder ring, closed.
 */
function rootRadius(
  upper: IAutoMovieLoftChain,
  calibration: IAutoMovieHumanBodyCalibration,
  side: "left" | "right",
): number {
  const event: IAutoMovieHumanBranchEvent = calibration.events.find(
    (e: IAutoMovieHumanBranchEvent): boolean =>
      e.parent === "upper" && e.direction === "down",
  )!;
  const ring: AutoMovieVector3Tuple[] = event.splits
    .find(
      (sp: IAutoMovieHumanBranchSplit): boolean => sp.child === `arm.${side}`,
    )!
    .arcs.flatMap(([from, to]: [number, number]): AutoMovieVector3Tuple[] => {
      const span: number = to >= from ? to - from : to + 2 * Math.PI - from;
      return humanCalibratedValue(AutoMovieEngineLoftChain.ring(
        upper,
        upper.layers[0]!.y,
        Array.from(
          { length: RING },
          (_: unknown, i: number): number => from + (span * i) / RING,
        ),
      ));
    });
  let perimeter: number = 0;
  ring.forEach((p: AutoMovieVector3Tuple, i: number): void => {
    const q: AutoMovieVector3Tuple = ring[(i + 1) % ring.length]!;
    perimeter += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  });
  return perimeter / (2 * Math.PI);
}
