import {
  IAutoMovieConstraintError,
  IAutoMovieIKDriver,
  IAutoMovieMatrix4,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { blendVector } from "../../animation-channels/blendVector";
import { compose, decompose, position } from "../../matrix/matrix4";
import {
  multiply,
  prepareSlerp,
  rotateVector,
} from "../../rotation/quaternion";
import { shortestArcBetween } from "../../rotation/shortestArcBetween";
import { add, length, normalize, scale, subtract } from "../../vectors/vector3";
import { readWorld } from "./readWorld";
import { recompose } from "./recompose";
import { validateInfluence } from "./validateInfluence";

/**
 * Apply CCD or FABRIK to a world-space chain and update the caller's
 * matrices.
 *
 * Provide at least two admitted chain nodes with positive link lengths. An
 * omitted iteration budget uses 10, and a residual within 1e-6 metres can
 * stop the solve early. Position and shortest-arc rotation updates use the
 * requested influence. The tip subtree is recomposed afterward.
 *
 * The solve uses geometric reach and authored chain order. Callers apply any
 * pole constraints or anatomical limits separately. A failure can follow
 * earlier writes.
 */
export function applyIterativeIK(
  d: IAutoMovieIKDriver,
  world: Map<string, number[]>,
  localById: Map<string, IAutoMovieTransform>,
  childrenById: Map<string, string[]>,
): void {
  validateInfluence("iterative IK", d.influence);
  const iterations: number = readIterations(d.iterations);
  const chainFinding = iterativeIKChainFinding("$input.chain", d.chain);
  if (chainFinding !== null) throw new Error(chainFinding.reason);

  const matrices: number[][] = d.chain.map((id: string): number[] =>
    readWorld(world, id, "iterative IK chain"),
  );
  const before: IAutoMovieVector3[] = matrices.map(
    (m: number[]): IAutoMovieVector3 => position(m),
  );
  const lengths: number[] = [];
  for (let i: number = 0; i + 1 < before.length; ++i) {
    const span: number = length(subtract(before[i + 1]!, before[i]!));
    if (span <= 0)
      throw new Error(
        `world driver iterative IK segment ${i} length must be > 0, but was ${span}`,
      );
    lengths.push(span);
  }
  const goal: IAutoMovieVector3 = position(
    readWorld(world, d.goal, "iterative IK goal"),
  );

  const after: IAutoMovieVector3[] =
    d.solver === "ccd"
      ? solveCcd(before, goal, iterations)
      : solveFabrik(before, lengths, goal, iterations);

  writeChain(d, world, matrices, before, after, childrenById, localById);
}

/**
 * Default finite iteration budget when the driver leaves iterations null. It
 * bounds solver work without promising convergence for every chain.
 */
const DEFAULT_ITERATIONS: number = 10;

/**
 * Tip-to-goal early-out tolerance in metres; this numeric residual does not
 * certify a visual threshold or joint range of motion.
 */
const CONVERGENCE_EPSILON: number = 1e-6;

/**
 * Deterministic fallback direction for the measure-zero degenerate where a
 * FABRIK pass lands two adjacent joints on the same point (the segment
 * direction is undefined). Any fixed unit vector restores totality without
 * hurting determinism.
 */
const FALLBACK_DIR: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

function readIterations(iterations: number | null): number {
  if (iterations === null) return DEFAULT_ITERATIONS;
  const finding = iterativeIKIterationFinding("$input.iterations", iterations);
  if (finding !== null) throw new Error(finding.reason);
  return iterations;
}

/** Iterative IK needs at least one link between the root and tip. */
export function iterativeIKChainFinding(
  path: string,
  chain: readonly string[],
): IAutoMovieConstraintError | null {
  if (chain.length >= 2) return null;
  return {
    domain: "constraint",
    kind: "range",
    severity: "error",
    path,
    value: chain,
    expected: "At least two chain nodes",
    reason: `world driver iterative IK chain needs at least 2 nodes, but had ${chain.length}`,
    fix: "Supply a root and a tip in the iterative IK chain",
  };
}

/** A supplied iteration budget must allow the iterative solver to run. */
export function iterativeIKIterationFinding(
  path: string,
  iterations: number | null,
): IAutoMovieConstraintError | null {
  if (iterations === null || !(iterations <= 0)) return null;
  return {
    domain: "constraint",
    kind: "range",
    severity: "error",
    path,
    value: iterations,
    expected: "A positive iteration budget",
    reason: `world driver iterative IK iterations must be a positive integer within the safe-integer range, but was ${iterations}`,
    fix: "Supply a positive iteration budget or use null for the default",
  };
}

/**
 * Cyclic coordinate descent: back-to-front, rotate each joint so the tip swings
 * toward the goal, positions only (rotations are lowered afterward).
 */
function solveCcd(
  before: readonly IAutoMovieVector3[],
  goal: IAutoMovieVector3,
  iterations: number,
): IAutoMovieVector3[] {
  const p: { x: number; y: number; z: number }[] = before.map(
    (v: IAutoMovieVector3): { x: number; y: number; z: number } => ({ ...v }),
  );
  const tip: number = p.length - 1;
  for (let it: number = 0; it < iterations; ++it) {
    if (
      length(
        subtract(p[tip]!, goal),
      ) <= CONVERGENCE_EPSILON
    )
      break;
    for (let j: number = tip - 1; j >= 0; --j) {
      // A degenerate direction (tip or goal exactly on the pivot) normalizes to
      // the zero vector, and rotationBetween of a zero vector is the identity.
      // The pivot simply contributes nothing that sweep, no guard needed.
      const rot: IAutoMovieQuaternion = shortestArcBetween(
        normalize(subtract(p[tip]!, p[j]!)),
        normalize(subtract(goal, p[j]!)),
      );
      for (let k: number = j + 1; k <= tip; ++k)
        p[k] = add(
          p[j]!,
          rotateVector(
            rot,
            subtract(p[k]!, p[j]!),
          ),
        );
    }
  }
  return p;
}

/**
 * FABRIK: alternate backward (tip pinned to the goal) and forward (root pinned
 * home) passes that re-place each joint at its exact segment length. A goal
 * beyond total reach resolves directly as full extension toward it: FABRIK's
 * canonical unreachable handling, and exactly "the chain points at what it
 * cannot touch".
 */
function solveFabrik(
  before: readonly IAutoMovieVector3[],
  lengths: readonly number[],
  goal: IAutoMovieVector3,
  iterations: number,
): IAutoMovieVector3[] {
  const p: { x: number; y: number; z: number }[] = before.map(
    (v: IAutoMovieVector3): { x: number; y: number; z: number } => ({ ...v }),
  );
  const tip: number = p.length - 1;
  const root: IAutoMovieVector3 = { ...p[0]! };
  const total: number = lengths.reduce(
    (sum: number, l: number): number => sum + l,
    0,
  );
  const toGoal: IAutoMovieVector3 = subtract(goal, root);
  const goalDistance: number = length(toGoal);

  if (goalDistance >= total) {
    // Segment lengths are validated strictly positive, so total > 0 and the
    // division below is always safe here.
    const dir: IAutoMovieVector3 = scale(toGoal, 1 / goalDistance);
    let cumulative: number = 0;
    for (let i: number = 1; i <= tip; ++i) {
      cumulative += lengths[i - 1]!;
      p[i] = add(
        root,
        scale(dir, cumulative),
      );
    }
    return p;
  }

  for (let it: number = 0; it < iterations; ++it) {
    if (
      length(
        subtract(p[tip]!, goal),
      ) <= CONVERGENCE_EPSILON
    )
      break;
    // backward: pin the tip on the goal, walk to the root
    p[tip] = { ...goal };
    for (let j: number = tip - 1; j >= 0; --j)
      p[j] = add(
        p[j + 1]!,
        scale(
          unitOr(subtract(p[j]!, p[j + 1]!)),
          lengths[j]!,
        ),
      );
    // forward: pin the root home, walk to the tip
    p[0] = { ...root };
    for (let j: number = 1; j <= tip; ++j)
      p[j] = add(
        p[j - 1]!,
        scale(
          unitOr(subtract(p[j]!, p[j - 1]!)),
          lengths[j - 1]!,
        ),
      );
  }
  return p;
}

/**
 * Unit vector of `v`, or the deterministic fallback when `v` is degenerate.
 */
function unitOr(v: IAutoMovieVector3): IAutoMovieVector3 {
  return length(v) < 1e-12 ? FALLBACK_DIR : normalize(v);
}

// The exact shortest-arc rotation now lives in worldShared.rotationBetween,
// promoted there (#643) so the iterative solvers, the analytic twoBone
// lowering, and the aim driver all share one deadzone-free implementation.

/**
 * Lower the positional solve into the world map: each non-tip joint's rotation
 * gets its segment's shortest-arc delta, everything blends by `influence`, and
 * the tip's subtree recomposes (the two-bone convention).
 */
function writeChain(
  d: IAutoMovieIKDriver,
  world: Map<string, number[]>,
  matrices: readonly number[][],
  before: readonly IAutoMovieVector3[],
  after: readonly IAutoMovieVector3[],
  childrenById: Map<string, string[]>,
  localById: Map<string, IAutoMovieTransform>,
): void {
  const t: number = d.influence;
  const tip: number = d.chain.length - 1;
  for (let j: number = 0; j <= tip; ++j) {
    const dec: IAutoMovieMatrix4.IDecomposeResult =
      decompose(matrices[j]!);
    const rotation: IAutoMovieQuaternion =
      j < tip
        ? prepareSlerp(
            dec.rotation,
            multiply(
              shortestArcBetween(
                unitOr(
                  subtract(before[j + 1]!, before[j]!),
                ),
                unitOr(
                  subtract(after[j + 1]!, after[j]!),
                ),
              ),
              dec.rotation,
            ),
          )(t)
        : dec.rotation;
    world.set(
      d.chain[j]!,
      compose(blendVector(before[j]!, after[j]!, t), rotation, dec.scale),
    );
  }
  recompose(d.chain[tip]!, world, localById, childrenById);
}
