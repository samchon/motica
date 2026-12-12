import { polynomialUnitRoots } from "../exact-polynomials/polynomialUnitRoots";
import type { ITransverseChord } from "./ITransverseChord";

/**
 * The greatest turn, radians, between two chords of a transverse wave over
 * every phase.
 *
 * The turn is `atan g₁(θ) − atan g₀(θ)`, each slope `g = p sin θ + q cos θ`.
 * Shifting the phase by a half turn negates both slopes, so the turn is odd in
 * that shift and its least value is the greatest negated. Its derivative's
 * sign is that of `g₁′(1 + g₀²) − g₀′(1 + g₁²)`, a homogeneous cubic in
 * `(sin θ, cos θ)`: divided by `cos³ θ` it is a cubic `F` in `τ = tan θ`,
 * with `g = pτ + q` and `g′ = p − qτ`. Its real roots on `[−1, 1]` and,
 * through `τ = ±1/u`, beyond it give every extremum on `(−π/2, π/2)`; the
 * quarter turn, where `cos θ` is zero, is read as well.
 */
export function transverseJointReach(
  behind: ITransverseChord,
  ahead: ITransverseChord,
): number {
  const p1: number = behind.sine;
  const q1: number = behind.cosine;
  const p0: number = ahead.sine;
  const q0: number = ahead.cosine;
  // F = (p1 − q1 τ)(1 + τ² + g0²) − (p0 − q0 τ)(1 + τ² + g1²), ascending.
  const f0: number = p1 * (1 + q0 * q0) - p0 * (1 + q1 * q1);
  const f1: number =
    2 * p1 * p0 * q0 - q1 * (1 + q0 * q0) - (2 * p0 * p1 * q1 - q0 * (1 + q1 * q1));
  const f2: number =
    p1 * (1 + p0 * p0) - 2 * q1 * p0 * q0 - (p0 * (1 + p1 * p1) - 2 * q0 * p1 * q1);
  const f3: number = q0 * (1 + p1 * p1) - q1 * (1 + p0 * p0);
  const phases: number[] = [0, Math.PI / 2];
  for (const u of polynomialUnitRoots([f0, f1, f2, f3]))
    phases.push(Math.atan(u));
  for (const u of polynomialUnitRoots([f0, -f1, f2, -f3]))
    phases.push(Math.atan(-u));
  for (const u of polynomialUnitRoots([f3, f2, f1, f0]))
    if (u > 0) phases.push(Math.atan(1 / u));
  for (const u of polynomialUnitRoots([-f3, f2, -f1, f0]))
    if (u > 0) phases.push(Math.atan(-1 / u));
  let reach: number = 0;
  for (const theta of phases) {
    const sine: number = Math.sin(theta);
    const cosine: number = Math.cos(theta);
    reach = Math.max(
      reach,
      Math.abs(
        Math.atan(p1 * sine + q1 * cosine) - Math.atan(p0 * sine + q0 * cosine),
      ),
    );
  }
  return reach;
}
