import type {
  AutoMovieHumanoidBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMovieMesh,
  IAutoMovieMeshSkin,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import { prepareHelperLocals } from "../helper-joints/prepareHelperLocals";
import type { IJointTransform } from "./IJointTransform";
import type { IPostStrainMorph } from "./IPostStrainMorph";
import { prepareJointTransforms } from "./prepareJointTransforms";
import { prepareMorphedPositionsBuffer } from "./prepareMorphedPositionsBuffer";

/**
 * Resolve one pose, then evaluate the requested points and differentials
 * with the same affine blend. The reader is valid until the next pose.
 * Positions use source offsets. Matrices follow the selected vertex order
 * and can cover a prefix when contact extends a strain patch. One pose
 * has one driven rest surface. Extra samples at its normal boundary
 * request positions only where the first pass has not produced them.
 */
export function prepareSkinEvaluation(
  mesh: IAutoMovieMesh,
  rest: readonly IAutoMovieResolvedBone[],
  helpers?: readonly IAutoMovieHelperBone[],
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
): (
  posed: readonly IAutoMovieResolvedBone[],
  helperPoses?: readonly IAutoMovieHelperPose[],
  residual?: IPostStrainMorph,
) => (
  subset: ArrayLike<number> | undefined,
  matrices?: Float64Array,
  out?: Float64Array,
  morphWeights?: readonly (number | undefined)[],
  rotations?: Float64Array,
  needed?: Uint8Array,
) => void {
  const skin: IAutoMovieMeshSkin = mesh.skin!;
  const transforms: ReturnType<typeof prepareJointTransforms> =
    prepareJointTransforms(skin.joints, rest, skin.rollHelpers, helpers);
  const locals: ReturnType<typeof prepareHelperLocals> =
    prepareHelperLocals(helpers ?? [], rest, jointAxes);
  const helperPose: Parameters<typeof locals>[0] = {};
  const count: number = mesh.positions.length / 3;
  const indices: Int32Array = Int32Array.from(skin.boneIndices);
  const weights: Float64Array = Float64Array.from(skin.weights);
  const dual: boolean = skin.method === "dual-quaternion";
  const pivots: Int32Array = new Int32Array(dual ? count : 0);
  for (let vertex: number = 0; vertex < count; ++vertex) {
    const base: number = 4 * vertex;
    let best: number = base;
    let sum: number = 0;
    for (let i: number = base; i < base + 4; ++i) {
      sum += weights[i]!;
      if (dual && weights[i]! > weights[best]!) best = i;
    }
    if (dual) pivots[vertex] = indices[best]!;
    if (sum !== 1)
      for (let i: number = base; i < base + 4; ++i)
        weights[i] = weights[i]! / sum;
  }
  const palette: Float64Array[] = dual ? [] :
    skin.joints.map((): Float64Array => new Float64Array(12));
  const ready: Uint8Array = new Uint8Array(palette.length);
  const rotation: Float64Array = new Float64Array(9);
  const scale: Float64Array = new Float64Array(dual ? 9 : 0);
  const map: Float64Array = new Float64Array(12);
  let joints: readonly IJointTransform[];
  let surface: Float64Array | undefined;
  let vectors: Float64Array | undefined;
  let morph: ReturnType<typeof prepareMorphedPositionsBuffer> | undefined;
  return (
    posed: readonly IAutoMovieResolvedBone[],
    helperPoses?: readonly IAutoMovieHelperPose[],
    residual?: IPostStrainMorph,
  ): typeof evaluate => {
    helperPose.helpers = helperPoses as IAutoMovieHelperPose[] | undefined;
    joints = transforms(posed, locals(helperPose, posed));
    surface = undefined;
    vectors = residual === undefined
      ? undefined
      : (morph ??= prepareMorphedPositionsBuffer(mesh))(
          residual.weights,
          residual.vectors,
        );
    ready.fill(0);
    return evaluate;
  };

  function evaluate(
    subset: ArrayLike<number> | undefined,
    matrices?: Float64Array,
    out?: Float64Array,
    morphWeights?: readonly (number | undefined)[],
    rotations?: Float64Array,
    needed?: Uint8Array,
  ): void {
    const positions: Float64Array | undefined = out === undefined
      ? undefined
      : (surface ??= (morph ??= prepareMorphedPositionsBuffer(mesh))(morphWeights));
    const length: number = subset?.length ?? count;
    for (let at: number = 0; at < length; ++at) {
      const vertex: number = subset?.[at] ?? at;
      const point: boolean = out !== undefined && (needed === undefined || !!needed[vertex]);
      if (dual) blendDual(vertex, point);
      else blendLinear(vertex, point);
      if (rotations !== undefined && 9 * at < rotations.length)
        rotations.set(rotation, 9 * at);
      if (matrices !== undefined && 9 * at < matrices.length)
        for (let k: number = 0; k < 9; ++k)
          matrices[9 * at + k] = map[k]!;
      if (!point || out === undefined || positions === undefined) continue;
      const offset: number = 3 * vertex;
      // The first pass and its requested boundary read disjoint points.
      // For the same affine blend S(x + e) − S(x) = A e. A residual
      // carries no translation. See posed-surface-strain.md.
      if (vectors) {
        const a: number = vectors[offset]!;
        const b: number = vectors[offset + 1]!;
        const c: number = vectors[offset + 2]!;
        if (a || b || c)
          for (let row: number = 0; row < 3; ++row) {
            const k: number = 3 * row;
            vectors[offset + row] =
              map[k]! * a + map[k + 1]! * b + map[k + 2]! * c;
          }
      }
      const x: number = positions[offset]!;
      const y: number = positions[offset + 1]!;
      const z: number = positions[offset + 2]!;
      for (let row: number = 0; row < 3; ++row) {
        const k: number = 3 * row;
        out[offset + row] = map[k]! * x + map[k + 1]! * y +
          map[k + 2]! * z + map[9 + row]!;
      }
    }
  }

  function blendLinear(vertex: number, point: boolean): void {
    const length: number = point ? 12 : 9;
    map.fill(0, 0, length);
    for (let k: number = 4 * vertex; k < 4 * vertex + 4; ++k) {
      const weight: number = weights[k]!;
      if (!weight) continue;
      const index: number = indices[k]!;
      const m: Float64Array = palette[index]!;
      if (ready[index]! < length) {
        const joint: IJointTransform = joints[index]!;
        const q: IAutoMovieQuaternion = joint.rotation;
        writeRotation(q.x, q.y, q.z, q.w);
        if (!ready[index]) compose(m, joint.scaled ? joint.stretch : undefined);
        if (point) {
          m[9] = joint.translation.x;
          m[10] = joint.translation.y;
          m[11] = joint.translation.z;
          if (joint.scaled)
            translate(m, joint.offset.x, joint.offset.y, joint.offset.z);
        }
        ready[index] = length;
      }
      for (let i: number = 0; i < length; ++i)
        map[i] = map[i]! + weight * m[i]!;
    }
  }

  function blendDual(vertex: number, point: boolean): void {
    const pivot: IAutoMovieQuaternion = joints[pivots[vertex]!]!.rotation;
    let rx: number = 0;
    let ry: number = 0;
    let rz: number = 0;
    let rw: number = 0;
    let dx: number = 0;
    let dy: number = 0;
    let dz: number = 0;
    let dw: number = 0;
    let ox: number = 0;
    let oy: number = 0;
    let oz: number = 0;
    let scaled: boolean = false;
    for (let k: number = 4 * vertex; k < 4 * vertex + 4; ++k) {
      const weight: number = weights[k]!;
      if (!weight) continue;
      const joint: IJointTransform = joints[indices[k]!]!;
      if (joint.scaled) {
        if (!scaled) {
          scale.fill(0);
          scale[0] = 1;
          scale[4] = 1;
          scale[8] = 1;
          scaled = true;
        }
        for (let j: number = 0; j < 9; ++j)
          scale[j] = scale[j]! + weight * (joint.stretch[j]! - (j % 4 === 0 ? 1 : 0));
        if (point) {
          ox += weight * joint.offset.x;
          oy += weight * joint.offset.y;
          oz += weight * joint.offset.z;
        }
      }
      const q: IAutoMovieQuaternion = joint.rotation;
      const aligned: number =
        q.x * pivot.x + q.y * pivot.y + q.z * pivot.z + q.w * pivot.w < 0
          ? -weight : weight;
      rx += aligned * q.x;
      ry += aligned * q.y;
      rz += aligned * q.z;
      rw += aligned * q.w;
      if (point) {
        dx += aligned * joint.dual.x;
        dy += aligned * joint.dual.y;
        dz += aligned * joint.dual.z;
        dw += aligned * joint.dual.w;
      }
    }
    const inv: number = 1 / Math.hypot(rx, ry, rz, rw);
    writeRotation(rx * inv, ry * inv, rz * inv, rw * inv);
    compose(map, scaled ? scale : undefined);
    if (!point) return;
    const factor: number = 2 * inv * inv;
    map[9] = factor * (rw * dx - dw * rx + ry * dz - rz * dy);
    map[10] = factor * (rw * dy - dw * ry + rz * dx - rx * dz);
    map[11] = factor * (rw * dz - dw * rz + rx * dy - ry * dx);
    if (scaled) translate(map, ox, oy, oz);
  }

  /** Carry the bind-space scale's offset through the rigid rotation. */
  function translate(m: Float64Array, x: number, y: number, z: number): void {
    for (let row: number = 0; row < 3; ++row) {
      const k: number = 3 * row;
      m[9 + row] = m[9 + row]! + rotation[k]! * x +
        rotation[k + 1]! * y + rotation[k + 2]! * z;
    }
  }

  function compose(m: Float64Array, stretch?: Float64Array): void {
    if (stretch === undefined) {
      m.set(rotation);
      return;
    }
    for (let i: number = 0; i < 9; i += 3)
      for (let j: number = 0; j < 3; ++j)
        m[i + j] = rotation[i]! * stretch[j]! +
          rotation[i + 1]! * stretch[3 + j]! + rotation[i + 2]! * stretch[6 + j]!;
  }

  function writeRotation(x: number, y: number, z: number, w: number): void {
    const xx: number = x * x;
    const yy: number = y * y;
    const zz: number = z * z;
    const xy: number = x * y;
    const xz: number = x * z;
    const yz: number = y * z;
    const wx: number = w * x;
    const wy: number = w * y;
    const wz: number = w * z;
    rotation[0] = 1 - 2 * (yy + zz);
    rotation[1] = 2 * (xy - wz);
    rotation[2] = 2 * (xz + wy);
    rotation[3] = 2 * (xy + wz);
    rotation[4] = 1 - 2 * (xx + zz);
    rotation[5] = 2 * (yz - wx);
    rotation[6] = 2 * (xz - wy);
    rotation[7] = 2 * (yz + wx);
    rotation[8] = 1 - 2 * (xx + yy);
  }
}
