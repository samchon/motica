import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";

import type { IHumanFaceUnitsFollowers } from "../face-units/IHumanFaceUnitsFollowers";
import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import { closeHumanBilabialRim } from "./closeHumanBilabialRim";
import type { IHumanHarmonicField } from "./IHumanHarmonicField";
import type { IHumanJawRig } from "./IHumanJawRig";
import type { IHumanJawTargetShape } from "./IHumanJawTargetShape";
import type { IHumanMouthLiningField } from "./IHumanMouthLiningField";
import type { IHumanOralTransfer } from "./IHumanOralTransfer";
import { prepareHumanLipCompression } from "./prepareHumanLipCompression";
import { prepareHumanLipOpening } from "./prepareHumanLipOpening";
import { prepareHumanMandibularClearance } from "./prepareHumanMandibularClearance";
import { prepareHumanOralTransfer } from "./prepareHumanOralTransfer";
import { subtractHumanJawCorrective } from "./subtractHumanJawCorrective";

/**
 * The skin targets of the ARKit jaw channels: what the jaw's turn about its
 * joint leaves of each channel's motion on the face.
 *
 * A channel turns the jaw joint (`IAutoMovieModel.expressionJoints`), and the
 * skin blends that turn by each vertex's jaw weight `w`. The face should move
 * instead as MetaHuman's jaw moves, the turn and its slide blended the same
 * way, plus the soft tissue `S`, what MakeHuman's target of the channel moves
 * beyond its own jaw's motion:
 *
 * `P(v) = B(M, w)(v) + S(v)`, `S(v) = T(v) - (B(H, w)(v) - v)`
 *
 * for MetaHuman's motion `M`, MakeHuman's jaw motion `H` fitted on HM08's
 * lower teeth (`fitHumanFaceUnitJaw`), the shift `T` carried from HM08
 * (`faceunits01`, `carryHumanFaceUnits`) and the skin's blend `B` of a motion
 * with the identity: the dual quaternion blend, or the linear one.
 *
 * For opening, the free edges follow this person's incisor travel
 * (`prepareHumanLipOpening`). A donor lip's full shift need not fit the
 * recipient's vestibule. The lining has no HM08 shift of its own, so
 * the soft component is read on the carried skin
 * only. Speech and opening carry the whole lip through its central and
 * corner controls. The free lining extends the resulting boundary motion
 * with the same harmonic operator as its jaw shares. The mucosa bound to
 * the bone has none, so it rides the jaw as the lower teeth do: the gums and
 * the floor's lining on the mandible, the palate's on the maxilla (Gray 1918,
 * XI.2a; `prepareHumanMouthLiningBinding`).
 *
 * A target shift `d` added before the skin turns by the blend's linear part
 * `L`, so the target stores `d = L^-1 (P(v) - B(J, w)(v))` for the joint's
 * turn `J`, which reproduces `P` at the channel's full weight, and the normal
 * delta `L^-1 n(P) - n` for the normal `n(P)` of the surface `P` makes, which
 * the skinning turns back into it. Pose space deformation stores a corrective
 * so, in the rest pose, by the inverse of the skinning (Lewis, Cordner and
 * Fong 2000).
 *
 * `jawOpen` slides nothing past its turn about the joint, and its target is
 * the corrective `jaw_open_corrective`, driven linearly by the jaw's flexion
 * through the channel's flexion to the flexion limit, so a pose's jaw and the
 * channel's open the same face. `jawLeft`, `jawRight` and `jawForward` keep
 * their channel's name.
 *
 * A viseme's motion (`deriveHumanVisemeJaws`) is MakeHuman's own, `M = H`, so
 * its target reproduces the carried `viseme_<name>` shift outside the lip
 * paths. After compression against the dental envelope, the soft tissues
 * share a displacement field through their thickness (`prepareHumanOralTransfer`).
 * Each viseme keeps its name. The turn also drives the opening
 * corrective. Each channel other than jawOpen therefore stores the difference
 * from the opening at its flexion, for positions and normals alike.
 *
 * References: J. P. Lewis, M. Cordner and N. Fong, "Pose space deformation: a
 * unified approach to shape interpolation and skeleton-driven deformation",
 * SIGGRAPH 2000, doi:10.1145/344779.344862; L. Kavan et al., "Geometric
 * skinning with approximate dual quaternion blending", ACM TOG 27(4), 2008.
 *
 * @param input The jaw, the skin's blend, rest positions and jaw weights, the
 *   carried targets, HM08's jaw motions by channel, the lining's vertices and
 *   its followers of the rims, and the target storer
 *   (`prepareHumanSkinTargetShape`).
 * @returns The jaw's targets that move a vertex.
 */
export function prepareHumanJawTargets(input: {
  jaw: Pick<IHumanJawRig, "pivot" | "flexionLimit"> & {
    channels: readonly IHumanJawRig.IMotion[];
  };
  method: "linear" | "dual-quaternion";
  positions: ArrayLike<number>;
  indices?: ArrayLike<number>;
  jawWeights: Float64Array;
  redistributeJaw?: (vertex: number, share: number) => number;
  carried: readonly IAutoMovieMeshMorphTarget[];
  motions: ReadonlyMap<string, IHumanRigidMotion>;
  lining: readonly number[];
  liningField?: IHumanMouthLiningField | null;
  mouth?: IAutoMovieHumanOralAnatomy;
  rimSides?: Int8Array;
  lipContact?: (z: number) => number;
  followers: IHumanFaceUnitsFollowers;
  shape: (
    shift: Float64Array,
    moved: readonly number[],
    pose?: {
      at: (v: number, out: number[]) => void;
      back: (v: number, normal: readonly number[], out: number[]) => void;
    },
  ) => IHumanJawTargetShape;
}): IAutoMovieMeshMorphTarget[] {
  /** Read vertex `v` of `positions` into `out`. */
  function read(positions: ArrayLike<number>, v: number, out: number[]): void {
    out[0] = positions[3 * v]!;
    out[1] = positions[3 * v + 1]!;
    out[2] = positions[3 * v + 2]!;
  }

  /**
   * MPFB2 drops shifts below `SIGNIFICANT_SHIFT_MINIMUM`, 0.0001 HM08 units,
   * 1e-5 m (mpfb2 d9648f3, `src/mpfb/services/faceservice.py`).
   */
  const SIGNIFICANT_SHIFT: number = 1e-5;

  /** The motion turning by `q` about `pivot`. */
  function about(
    q: AutoMovieQuaternionTuple,
    pivot: readonly number[],
  ): IHumanRigidMotion {
    const turned: number[] = rotate(q, pivot);
    return {
      rotation: q,
      translation: [
        pivot[0]! - turned[0]!,
        pivot[1]! - turned[1]!,
        pivot[2]! - turned[2]!,
      ],
    };
  }

  interface IBlend {
    apply: (point: readonly number[], out: number[]) => void;
    solve: (vector: readonly number[], out: number[]) => void;
  }

  type BlendAt = (weight: number) => IBlend;

  /**
   * A motion blended with the identity at weight `w`, as the engine skins a
   * vertex whose other joints stay still: the dual quaternion linear blend
   * normalized by its real part, or the linear blend of the two maps. `solve`
   * applies the inverse of the blend's linear part.
   */
  function prepareBlend(
    motion: IHumanRigidMotion,
    method: "linear" | "dual-quaternion",
  ): BlendAt {
    const cache: Map<number, IBlend> = new Map();
    function memoize(build: BlendAt): BlendAt {
      return (weight: number): IBlend => {
        let value: IBlend | undefined = cache.get(weight);
        if (!value) {
          value = build(weight);
          cache.set(weight, value);
        }
        return value;
      };
    }
    // The engine aligns each joint's quaternion with the vertex's heaviest
    // joint's; the identity's is (0, 0, 0, 1).
    const sign: number = motion.rotation[3] < 0 ? -1 : 1;
    const [qx, qy, qz, qw]: AutoMovieQuaternionTuple = motion.rotation.map(
      (c: number): number => sign * c,
    ) as AutoMovieQuaternionTuple;
    const [tx, ty, tz]: AutoMovieVector3Tuple = motion.translation;
    if (method === "dual-quaternion") {
      // The dual part of x -> R x + t is (t, 0) q / 2.
      const dx: number = 0.5 * (tx * qw + ty * qz - tz * qy);
      const dy: number = 0.5 * (-tx * qz + ty * qw + tz * qx);
      const dz: number = 0.5 * (tx * qy - ty * qx + tz * qw);
      const dw: number = 0.5 * (-tx * qx - ty * qy - tz * qz);
      return memoize((w: number): IBlend => {
        const rx0: number = w * qx;
        const ry0: number = w * qy;
        const rz0: number = w * qz;
        const rw0: number = 1 - w + w * qw;
        const length: number = Math.hypot(rx0, ry0, rz0, rw0);
        const r: AutoMovieQuaternionTuple = [
          rx0 / length,
          ry0 / length,
          rz0 / length,
          rw0 / length,
        ];
        const [ex, ey, ez, ew]: AutoMovieQuaternionTuple = [dx, dy, dz, dw].map(
          (c: number): number => (w * c) / length,
        ) as AutoMovieQuaternionTuple;
        // translation = 2 (rw d - dw r + r x d), as the engine's blend reads it.
        const slide: number[] = [
          2 * (r[3] * ex - ew * r[0] + (r[1] * ez - r[2] * ey)),
          2 * (r[3] * ey - ew * r[1] + (r[2] * ex - r[0] * ez)),
          2 * (r[3] * ez - ew * r[2] + (r[0] * ey - r[1] * ex)),
        ];
        let inverse: AutoMovieQuaternionTuple | undefined;
        return {
          apply: (point: readonly number[], out: number[]): void => {
            const turned: number[] = rotate(r, point);
            out[0] = turned[0]! + slide[0]!;
            out[1] = turned[1]! + slide[1]!;
            out[2] = turned[2]! + slide[2]!;
          },
          solve: (vector: readonly number[], out: number[]): void => {
            inverse ??= [-r[0], -r[1], -r[2], r[3]];
            const back: number[] = rotate(inverse, vector);
            out[0] = back[0]!;
            out[1] = back[1]!;
            out[2] = back[2]!;
          },
        };
      });
    }
    // (1 - w) x + w (R x + t), whose linear part is (1 - w) I + w R.
    const rotation: number[] = [
      1 - 2 * (qy * qy + qz * qz),
      2 * (qx * qy - qz * qw),
      2 * (qx * qz + qy * qw),
      2 * (qx * qy + qz * qw),
      1 - 2 * (qx * qx + qz * qz),
      2 * (qy * qz - qx * qw),
      2 * (qx * qz - qy * qw),
      2 * (qy * qz + qx * qw),
      1 - 2 * (qx * qx + qy * qy),
    ];
    return memoize((w: number): IBlend => {
      const m: number[] = rotation.map((c: number, k: number): number => w * c + (k % 4 === 0 ? 1 - w : 0));
      const shift: number[] = motion.translation.map((c: number): number => w * c);
      let inverse: number[] | undefined;
      function invert(): number[] {
        const adjugate: number[] = [
          m[4]! * m[8]! - m[5]! * m[7]!,
          m[2]! * m[7]! - m[1]! * m[8]!,
          m[1]! * m[5]! - m[2]! * m[4]!,
          m[5]! * m[6]! - m[3]! * m[8]!,
          m[0]! * m[8]! - m[2]! * m[6]!,
          m[2]! * m[3]! - m[0]! * m[5]!,
          m[3]! * m[7]! - m[4]! * m[6]!,
          m[1]! * m[6]! - m[0]! * m[7]!,
          m[0]! * m[4]! - m[1]! * m[3]!,
        ];
        const det: number = m[0]! * adjugate[0]! + m[1]! * adjugate[3]! + m[2]! * adjugate[6]!;
        return adjugate.map((c: number): number => c / det);
      }
      return {
        apply: (point: readonly number[], out: number[]): void => {
          for (let a: number = 0; a < 3; ++a)
            out[a] =
              m[3 * a]! * point[0]! +
              m[3 * a + 1]! * point[1]! +
              m[3 * a + 2]! * point[2]! +
              shift[a]!;
        },
        solve: (vector: readonly number[], out: number[]): void => {
          inverse ??= invert();
          const [x, y, z]: AutoMovieVector3Tuple = [vector[0]!, vector[1]!, vector[2]!];
          for (let a: number = 0; a < 3; ++a)
            out[a] =
              inverse[3 * a]! * x + inverse[3 * a + 1]! * y + inverse[3 * a + 2]! * z;
        },
      };
    });
  }

  /** Turn a vector by a unit quaternion `[x, y, z, w]`. */
  function rotate(
    q: AutoMovieQuaternionTuple,
    p: readonly number[],
  ): number[] {
    const [x, y, z, w]: AutoMovieQuaternionTuple = q;
    const tx: number = 2 * (y * p[2]! - z * p[1]!);
    const ty: number = 2 * (z * p[0]! - x * p[2]!);
    const tz: number = 2 * (x * p[1]! - y * p[0]!);
    return [
      p[0]! + w * tx + (y * tz - z * ty),
      p[1]! + w * ty + (z * tx - x * tz),
      p[2]! + w * tz + (x * ty - y * tx),
    ];
  }

  const { jaw, positions, jawWeights, followers }: typeof input = input;
  const { liningField, rimSides, mouth, lipContact }: typeof input = input;
  const { redistributeJaw }: typeof input = input;
  let bound: Float64Array = jawWeights;
  const vertexCount: number = positions.length / 3;
  const shift: Float64Array = new Float64Array(3 * vertexCount);
  const carried: Float64Array = new Float64Array(3 * vertexCount);
  const soft: Float64Array = new Float64Array(3 * vertexCount);
  const lining: Uint8Array = new Uint8Array(vertexCount);
  for (const v of input.lining) lining[v] = 1;

  // The jaw, lining and lip paths each contribute their own support.
  // A channel can move additional vertices through its carried target.
  const weighed: number[] = [];
  const support: Uint8Array = new Uint8Array(vertexCount);
  for (let v: number = 0; v < vertexCount; ++v)
    if (jawWeights[v]! > 0) {
      support[v] = 1;
      weighed.push(v);
    }
  function include(v: number): void {
    if (support[v] === 0) {
      support[v] = 1;
      weighed.push(v);
    }
  }
  for (const v of followers.vertices) include(v);
  if (liningField) {
    for (const v of liningField.vertices) include(v);
    for (const [v, host] of liningField.crease) {
      include(v);
      include(host);
    }
  }

  // Opening and speech extend the list with their own skin support.
  // Only points acquiring a jaw share also need the other correctives.
  const common: number = weighed.length;
  const oralOnly: number = 2;
  let passive: number[] | undefined;
  function jawVertices(): number[] {
    if (weighed.length === common) return weighed;
    if (passive) return passive;
    passive = weighed.slice(0, common);
    for (let i: number = common; i < weighed.length; ++i) {
      const v: number = weighed[i]!;
      if (bound[v] !== jawWeights[v]) passive.push(v);
      else support[v] = oralOnly;
    }
    return passive;
  }

  const pivot: readonly number[] = jaw.pivot;
  const open: IHumanJawRig.IMotion | undefined = jaw.channels.find(
    (c: IHumanJawRig.IMotion): boolean => c.channel === "jawOpen",
  );
  const targets: IAutoMovieMeshMorphTarget[] = [];
  let compression: ReturnType<typeof prepareHumanLipCompression> | undefined;
  let clearance: ReturnType<typeof prepareHumanMandibularClearance> | undefined;
  const point: number[] = [0, 0, 0];
  const target: number[] = [0, 0, 0];
  const joint: number[] = [0, 0, 0];
  const mh: number[] = [0, 0, 0];
  const hm: number[] = [0, 0, 0];
  let opening: IHumanJawTargetShape | undefined;
  let paths: ReturnType<typeof prepareHumanLipOpening> | null | undefined;
  let rhs: Float64Array[] | undefined;
  let transfer: IHumanOralTransfer | null = null;
  const channels: readonly IHumanJawRig.IMotion[] =
    open === undefined || open === jaw.channels[0]
      ? jaw.channels
      : [open, ...jaw.channels.filter((c: IHumanJawRig.IMotion): boolean => c !== open)];
  for (const channel of channels) {
    const turn: IHumanRigidMotion = about(channel.rotation, pivot);
    const placeTurn: BlendAt = prepareBlend(turn, input.method);
    const [x, y, z]: AutoMovieVector3Tuple = turn.translation;
    const [dx, dy, dz]: AutoMovieVector3Tuple = channel.residual;
    const placeJaw: BlendAt = dx === 0 && dy === 0 && dz === 0
      ? placeTurn
      : prepareBlend({
          rotation: channel.rotation,
          translation: [x + dx, y + dy, z + dz],
        }, input.method);
    const donor: IHumanRigidMotion | undefined = input.motions.get(channel.channel);
    const placeDonor: BlendAt | undefined = donor && prepareBlend(donor, input.method);
    const source: IAutoMovieMeshMorphTarget | undefined = input.carried.find(
      (t: IAutoMovieMeshMorphTarget): boolean => t.name === channel.channel,
    );
    const speech: boolean = channel.channel.startsWith("viseme_");
    const active: boolean = channel === open || speech;
    if (active && paths === undefined)
      paths = mouth && lipContact && rimSides?.some((side: number): boolean => side !== 0)
        ? prepareHumanLipOpening(mouth, rimSides, lipContact, positions, lining, include)
        : null;
    const vertices: number[] = [...(active ? weighed : jawVertices())];
    if (source !== undefined)
      (source.indices ?? []).forEach((v: number, r: number): void => {
        carried[3 * v] = source.positions[3 * r]!;
        carried[3 * v + 1] = source.positions[3 * r + 1]!;
        carried[3 * v + 2] = source.positions[3 * r + 2]!;
        if (support[v] === 0 || (!active && support[v] === oralOnly)) vertices.push(v);
      });

    const seal: ReturnType<typeof closeHumanBilabialRim> =
      channel.channel === "viseme_PP" && rimSides
        ? closeHumanBilabialRim(positions, rimSides, carried, support, vertices)
        : undefined;
    const lip: ReturnType<ReturnType<typeof prepareHumanLipOpening>> | undefined =
      active ? paths?.(channel, carried) : undefined;
    if (mouth && speech && compression === undefined)
      compression = prepareHumanLipCompression(mouth, positions);
    const relief: ReturnType<typeof prepareHumanLipCompression> | undefined =
      speech ? compression : undefined;
    if (relief && clearance === undefined && input.indices && input.mouth && input.lining.length)
      clearance = prepareHumanMandibularClearance(
        input.mouth, positions, input.indices, lining, jawWeights, followers.vertices,
      );
    const rigid: IBlend["apply"] | undefined =
      relief && clearance ? placeJaw(1).apply : undefined;
    // Read the soft component on the skin. Reuse the consumed donor
    // buffer for the jaw's posed positions until the lining has followed.
    for (const v of vertices) {
      read(positions, v, point);
      placeJaw(jawWeights[v]!).apply(point, mh);
      if (lining[v] !== 1) {
        if (placeDonor) placeDonor(jawWeights[v]!).apply(point, hm);
        for (let a: number = 0; a < 3; ++a)
          soft[3 * v + a] = carried[3 * v + a]! - (placeDonor ? hm[a]! - point[a]! : 0);
        lip?.(v, point, mh, soft);
        // The free lining must inherit any change to its rim's motion.
        if (rigid && clearance) clearance(v, point, mh, soft, rigid);
      }
      for (let a: number = 0; a < 3; ++a) carried[3 * v + a] = mh[a]!;
    }
    if (lip && liningField) {
      // Reconstruct the boundary displacement, including the rigid jaw.
      // The fixed head has no row in the compact channel vertex list.
      for (const [v, host] of liningField.crease)
        for (let a: number = 0; a < 3; ++a) {
          const j: number = 3 * v + a;
          const h: number = 3 * host + a;
          soft[j] = carried[h]! + soft[h]! - positions[h]! + positions[j]! - carried[j]!;
        }
      if (liningField.field) {
        const { boundary, nodes, solve }: IHumanHarmonicField = liningField.field;
        rhs ??= Array.from(
          { length: 3 }, (): Float64Array => new Float64Array(nodes.length),
        );
        const sums: Float64Array[] = rhs;
        boundary((i: number, v: number, weight: number): void => {
          for (let a: number = 0; a < 3; ++a) {
            const j: number = 3 * v + a;
            const motion: number = support[v] ? carried[j]! - positions[j]! : 0;
            sums[a]![i]! += weight * (motion + soft[j]!);
          }
        });
        for (let a: number = 0; a < 3; ++a) {
          const values: Float64Array = solve(sums[a]!);
          for (let i: number = 0; i < liningField.vertices.length; ++i) {
            const j: number = 3 * liningField.vertices[i]! + a;
            soft[j] = values[liningField.rows[i]!]! + positions[j]! - carried[j]!;
          }
          sums[a]!.fill(0);
        }
      }
    } else for (let n: number = 0; n < followers.vertices.length; ++n) {
      const v: number = followers.vertices[n]!;
      for (let k: number = followers.starts[n]!; k < followers.starts[n + 1]!; ++k) {
        const leader: number = followers.leaders[k]!;
        const w: number = followers.weights[k]!;
        soft[3 * v] = soft[3 * v]! + w * soft[3 * leader]!;
        soft[3 * v + 1] = soft[3 * v + 1]! + w * soft[3 * leader + 1]!;
        soft[3 * v + 2] = soft[3 * v + 2]! + w * soft[3 * leader + 2]!;
      }
    }

    // The oral field lives in posed space. Complete the displacement
    // before subtracting the joint or storing a sparse corrective.
    const coupled: boolean = active && mouth !== undefined &&
      input.indices !== undefined && input.lining.length > 0 && open !== undefined;
    if (coupled) {
      for (const v of vertices) {
        const i: number = 3 * v;
        const x: number = carried[i]! + soft[i]!;
        const y: number = carried[i + 1]! + soft[i + 1]!;
        const z: number = carried[i + 2]! + soft[i + 2]!;
        soft[i] = x + (relief?.(v, x, y, z) ?? 0) - positions[i]!;
        soft[i + 1] = y - positions[i + 1]!;
        soft[i + 2] = z - positions[i + 2]!;
      }
      if (channel === open)
        transfer = prepareHumanOralTransfer({
          positions, indices: input.indices!, mouth: mouth!, lining, liningField,
          pivot, jawWeights, opening: soft,
        });
      if (transfer) {
        if (channel === open) {
          if (redistributeJaw) {
            bound = jawWeights.slice();
            transfer.bind((v: number, share: number): void => {
              bound[v] = redistributeJaw(v, share);
            });
          }
          // The opening determines the common support. A stationary head
          // vertex may acquire jaw weight even if no donor listed it.
          const extra: Set<number> = new Set(vertices.slice(weighed.length));
          for (const v of transfer.vertices) {
            if (support[v]) continue;
            include(v);
            if (extra.has(v)) continue;
            vertices.push(v);
            for (let a: number = 0; a < 3; ++a)
              carried[3 * v + a] = positions[3 * v + a]!;
          }
        }
        transfer.apply(soft, placeTurn(1).apply);
        seal?.(soft);
      }
    }
    const base: ArrayLike<number> = coupled ? positions : carried;
    const moved: number[] = [];
    for (const v of vertices) {
      const w: number = bound[v]!;
      const blendTurn: IBlend = placeTurn(w);
      if (placeTurn === placeJaw && w === jawWeights[v]) read(carried, v, joint);
      else {
        read(positions, v, point);
        blendTurn.apply(point, joint);
      }
      for (let a: number = 0; a < 3; ++a)
        target[a] = base[3 * v + a]! + soft[3 * v + a]!;
      if (!coupled && relief !== undefined)
        target[0]! += relief(v, target[0]!, target[1]!, target[2]!);
      for (let a: number = 0; a < 3; ++a) target[a]! -= joint[a]!;
      blendTurn.solve(target, joint);
      if (Math.hypot(joint[0]!, joint[1]!, joint[2]!) <= SIGNIFICANT_SHIFT)
        continue;
      shift[3 * v] = joint[0]!;
      shift[3 * v + 1] = joint[1]!;
      shift[3 * v + 2] = joint[2]!;
      moved.push(v);
    }
    for (const v of vertices) {
      carried.fill(0, 3 * v, 3 * v + 3);
      soft.fill(0, 3 * v, 3 * v + 3);
    }
    // The driver's two or three control points lie on the same line. It
    // holds the endpoint outputs outside the interval.
    const weight: number = opening === undefined || open === undefined
      ? 0
      : Math.max(0, Math.min(channel.flexion, Math.max(open.flexion, jaw.flexionLimit))) /
        open.flexion;
    if (moved.length === 0 && weight === 0) continue;
    moved.sort((a: number, b: number): number => a - b);
    // The target's surface is the posed one, and its normals turn back by the
    // skinning's inverse (`prepareHumanSkinTargetShape`).
    const stored: IHumanJawTargetShape = input.shape(shift, moved, {
      at: (v: number, out: number[]): void => {
        read(positions, v, point);
        for (let a: number = 0; a < 3; ++a)
          point[a] = point[a]! + shift[3 * v + a]!;
        placeTurn(bound[v]!).apply(point, out);
      },
      back: (v: number, normal: readonly number[], out: number[]): void =>
        placeTurn(bound[v]!).solve(normal, out),
    });
    for (const v of moved) shift.fill(0, 3 * v, 3 * v + 3);
    if (channel.channel !== "jawOpen") {
      const residual: IHumanJawTargetShape = weight === 0
        ? stored
        : subtractHumanJawCorrective(stored, opening!, weight);
      targets.push({ name: channel.channel, ...residual });
      continue;
    }
    opening = stored;
    const full: number = open!.flexion;
    targets.push({
      name: "jaw_open_corrective",
      ...stored,
      driver: {
        bone: "jaw",
        axis: "flexion",
        curve: {
          points:
            jaw.flexionLimit > full
              ? [
                  { source: 0, output: 0 },
                  { source: full, output: 1 },
                  { source: jaw.flexionLimit, output: jaw.flexionLimit / full },
                ]
              : [
                  { source: 0, output: 0 },
                  { source: full, output: 1 },
                ],
        },
      },
    });
  }
  return targets;
}
