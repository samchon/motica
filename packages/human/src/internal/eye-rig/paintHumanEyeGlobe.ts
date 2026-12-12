/**
 * Paint an eye globe's pupil, iris and limbus as vertex colours that tint its
 * white material.
 *
 * The globe looks along local +X. A vertex in front of the centre lies at
 * radius `hypot(y, z)` from the gaze axis: the pupil within `PUPIL`, the iris
 * out to `IRIS`, its outer edge darkening into the limbal ring, and the sclera
 * beyond, each boundary blended over `EDGE`. Every radius is an adult's,
 * scaled by this globe's diameter over the adult `GLOBE`.
 *
 * @param positions The globe's vertices about its centre, local frame, metres.
 * @returns Linear RGB per vertex, `[r, g, b, ...]`.
 */
export function paintHumanEyeGlobe(positions: readonly number[]): number[] {
  let equator: number = 0;
  for (let v: number = 0; v < positions.length; v += 3)
    equator = Math.max(equator, Math.hypot(positions[v + 1]!, positions[v + 2]!));
  const scale: number = (2 * equator * 1000) / GLOBE;
  const pupil: number = (PUPIL * scale) / 1000;
  const iris: number = (IRIS * scale) / 1000;
  const limbus: number = (LIMBUS * scale) / 1000;
  const edge: number = (EDGE * scale) / 1000;
  const colours: number[] = new Array<number>(positions.length);
  for (let v: number = 0; v < positions.length; v += 3) {
    const rho: number = Math.hypot(positions[v + 1]!, positions[v + 2]!);
    const front: boolean = positions[v]! > 0;
    // Weights of the pupil, the iris, the limbal ring and the sclera.
    const inIris: number = front ? 1 - smoothstep(iris - edge, iris + edge, rho) : 0;
    const inPupil: number = front ? 1 - smoothstep(pupil - edge, pupil + edge, rho) : 0;
    const ring: number = front ? smoothstep(iris - limbus, iris, rho) * inIris : 0;
    for (let k: number = 0; k < 3; ++k) {
      const coloured: number =
        PUPIL_COLOUR[k]! * inPupil +
        (IRIS_COLOUR[k]! * (1 - ring) + LIMBUS_COLOUR[k]! * ring) * (inIris - inPupil);
      colours[v + k] = coloured + (1 - inIris);
    }
  }
  return colours;
}

/** Hermite smoothstep from `a` to `b`. */
function smoothstep(a: number, b: number, x: number): number {
  const t: number = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Source: the adult globe's diameter, 24 mm (Bekerman, Gottlieb and Vaiman
 * 2014, "Variations in eyeball diameters of the healthy adults", J.
 * Ophthalmol., 503645: axial 23.7, transverse 24.2 mm).
 */
const GLOBE: number = 24;

/**
 * Source: the pupil's radius, mm, at a 4 mm diameter, the adult pupil under
 * indoor light (Watson and Yellott 2012, "A unified formula for light-adapted
 * pupil size", J. Vis. 12(10):12).
 */
const PUPIL: number = 2;

/**
 * Source: the iris's radius, mm, half the horizontal visible iris diameter,
 * 11.71 mm (Rüfer, Schröder and Erb 2005, "White-to-white corneal diameter",
 * Cornea 24(3):259-261).
 */
const IRIS: number = 5.85;

/** ESTIMATE: the limbal ring's width inside the iris's edge, mm. */
const LIMBUS: number = 0.6;

/** Own: the half-width each boundary blends over, mm. */
const EDGE: number = 0.15;

/** Own: the pupil's tint, near black. */
const PUPIL_COLOUR: readonly number[] = [0.02, 0.015, 0.015];

/**
 * ESTIMATE: a brown iris, the commonest colour across populations, in linear
 * RGB chosen by eye.
 */
const IRIS_COLOUR: readonly number[] = [0.2, 0.1, 0.045];

/** Own: the limbal ring's tint, a darker brown. */
const LIMBUS_COLOUR: readonly number[] = [0.07, 0.04, 0.025];
