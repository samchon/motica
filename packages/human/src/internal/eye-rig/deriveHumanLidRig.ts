import type {
  AutoMovieClinicalAxis,
  AutoMovieSkinHelperBone,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperFollowTerm,
  IAutoMovieJointAxes,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_LID_LAW } from "./HUMAN_LID_LAW";
import type { IHumanLidLaw } from "./IHumanLidLaw";
import type { IHumanLidRig } from "./IHumanLidRig";
import { prepareHumanGlobeRadius } from "./prepareHumanGlobeRadius";

/**
 * Derive each eye's lid helpers, their channel rows and the lids' shares of
 * the skin, as MetaHuman turns `FACIAL_*_EyelidUpperA` and
 * `FACIAL_*_EyelidLowerA` about the globe centre.
 *
 * Each lid turns about its globe centre on the eye's clinical axes, so a lid
 * vertex keeps its distance from the centre as the lid closes over the globe.
 * The margins are read on the skin column by column across the fissure, a
 * column being the lid vertices in one millimetre of the eye's lateral axis:
 * the upper margin is the column's lowest upper-lid vertex near the globe
 * and the lower margin its highest lower-lid one, by their angle about the
 * flexion axis seen from the centre. Their angle apart over the pupil, on the
 * gaze axis, is the contact the lids close to (`IAutoMovieHelperClosure`).
 *
 * MPFB2's `orbicularis03` and `orbicularis04` weights, carried onto the skin
 * through HM08's binding, give each vertex its lid's share of the head
 * weight. A column's margin takes the column's fissure over the contact, so
 * every column's margins meet as the lids' closing turns reach the contact,
 * and the band behind it its carried share over the margin's. The blink row
 * closes the margins exactly at one: MetaHuman's rows, angles scaled by the
 * contact over MetaHuman's and slides by the globe over MetaHuman's, are laid
 * on the left lids and mirrored onto the right ones.
 *
 * @param input The rest skin, the carried lid shares, each eye's bone, rest,
 *   centre and globe, and the head's rest rotation.
 * @returns Helpers for each eye with both lids bound near its globe, or
 *   `null` if no eye has both bindings.
 */
export function deriveHumanLidRig(input: {
  positions: ArrayLike<number>;
  margins?: ReadonlyMap<number, [number[], number[]]>;
  influence?: Map<number, number>;
  upper: Float64Array;
  lower: Float64Array;
  eyes: readonly {
    bone: "leftEye" | "rightEye";
    rest: IAutoMovieTransform;
    centre: readonly [number, number, number];
    globe: ArrayLike<number>;
  }[];
  head: IAutoMovieQuaternion;
}): IHumanLidRig | null {
  const vertexCount: number = input.positions.length / 3;
  const upperShare: Float64Array = new Float64Array(vertexCount);
  const lowerShare: Float64Array = new Float64Array(vertexCount);
  const helpers: IAutoMovieHelperBone[] = [];
  const expressionJoints: IAutoMovieExpressionJoint[] = [];
  const sides: IHumanLidRig.ISide[] = [];
  for (const eye of input.eyes) {
    const left: boolean = eye.bone === "leftEye";
    const [cx, cy, cz] = eye.centre;
    const radius = prepareHumanGlobeRadius(eye.globe);
    const equator: number = radius(0, 1, 0);
    const reach: number = REACH * equator;
    const vertices: number[] = [];
    for (let v: number = 0; v < vertexCount; ++v) {
      const z: number = input.positions[3 * v + 2]!;
      if (Math.sign(z) !== Math.sign(cz)) continue;
      const dx: number = input.positions[3 * v]! - cx;
      const dy: number = input.positions[3 * v + 1]! - cy;
      const dz: number = z - cz;
      if (Math.hypot(dx, dy, dz) <= reach) vertices.push(v);
    }
    const gaps: Float64Array = new Float64Array(vertices.length);
    let peakUpper: number = 0;
    let peakLower: number = 0;
    vertices.forEach((v: number, n: number): void => {
      const dx: number = input.positions[3 * v]! - cx;
      const dy: number = input.positions[3 * v + 1]! - cy;
      const dz: number = input.positions[3 * v + 2]! - cz;
      gaps[n] = Math.hypot(dx, dy, dz) - radius(dx, dy, dz);
      peakUpper = Math.max(peakUpper, input.upper[v]!);
      peakLower = Math.max(peakLower, input.lower[v]!);
    });

    // A zero peak cannot define a margin by a fraction of that peak.
    if (peakUpper === 0 || peakLower === 0) continue;
    // The margins column by column: the lowest upper-lid and the highest
    // lower-lid vertex near the globe, by angle about the flexion axis.
    const width: number = COLUMN * equator;
    const marginGap: number = NEAR * equator;
    let zMin: number = Infinity;
    let zMax: number = -Infinity;
    const near: number[] = [];
    vertices.forEach((v: number, n: number): void => {
      if (input.positions[3 * v]! - cx <= 0 || gaps[n]! > marginGap) return;
      if (
        input.upper[v]! < MARGIN_SHARE * peakUpper &&
        input.lower[v]! < MARGIN_SHARE * peakLower
      )
        return;
      near.push(v);
      const dz: number = input.positions[3 * v + 2]! - cz;
      zMin = Math.min(zMin, dz);
      zMax = Math.max(zMax, dz);
    });
    // A skin whose lids take no share of the head, such as one without a
    // bound face, has no lids to turn.
    if (near.length === 0) continue;
    const columns: number = Math.max(1, Math.ceil((zMax - zMin) / width));
    const upperPhi: Float64Array = new Float64Array(columns).fill(Infinity);
    const lowerPhi: Float64Array = new Float64Array(columns).fill(-Infinity);
    const upperAt: Float64Array = new Float64Array(columns);
    const lowerAt: Float64Array = new Float64Array(columns);
    for (const v of near) {
      const dx: number = input.positions[3 * v]! - cx;
      const dy: number = input.positions[3 * v + 1]! - cy;
      const dz: number = input.positions[3 * v + 2]! - cz;
      const c: number = Math.min(columns - 1, Math.floor((dz - zMin) / width));
      const phi: number = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (input.upper[v]! >= MARGIN_SHARE * peakUpper && phi < upperPhi[c]!) {
        upperPhi[c] = phi;
        upperAt[c] = input.upper[v]!;
      }
      if (input.lower[v]! >= MARGIN_SHARE * peakLower && phi > lowerPhi[c]!) {
        lowerPhi[c] = phi;
        lowerAt[c] = input.lower[v]!;
      }
    }
    // Each column's fissure and margin shares, smoothed by [1, 2, 1] / 4;
    // a column missing a margin is closed.
    const fissure: Float64Array = new Float64Array(columns);
    for (let c: number = 0; c < columns; ++c)
      fissure[c] =
        Number.isFinite(upperPhi[c]!) && Number.isFinite(lowerPhi[c]!)
          ? Math.max(0, upperPhi[c]! - lowerPhi[c]!)
          : 0;
    const smooth = (field: Float64Array): Float64Array =>
      field.map(
        (value: number, c: number): number =>
          (field[Math.max(0, c - 1)]! + 2 * value + field[Math.min(columns - 1, c + 1)]!) / 4,
      );
    const fissures: Float64Array = smooth(fissure);
    const upperMargins: Float64Array = smooth(
      upperAt.map((s: number): number => (s > 0 ? s : peakUpper)),
    );
    const lowerMargins: Float64Array = smooth(
      lowerAt.map((s: number): number => (s > 0 ? s : peakLower)),
    );
    // A field at lateral offset `dz`, linear between column centres; a
    // fissure is closed outside the columns.
    const at = (field: Float64Array, dz: number, outside: number | null): number => {
      const t: number = (dz - zMin) / width - 0.5;
      if (t < -0.5 || t > columns - 0.5)
        return outside === null ? field[t < 0 ? 0 : columns - 1]! : outside;
      const c: number = Math.max(0, Math.min(columns - 1, Math.floor(t)));
      const d: number = Math.min(columns - 1, c + 1);
      const f: number = Math.max(0, Math.min(1, t - c));
      return field[c]! * (1 - f) + field[d]! * f;
    };
    const contact: number = at(fissures, 0, 0);
    if (!(contact > 0))
      throw new Error(`deriveHumanLidRig: the ${eye.bone} lids meet over the pupil at rest`);

    for (const v of vertices) {
      const dz: number = input.positions[3 * v + 2]! - cz;
      const k: number = at(fissures, dz, 0) / contact;
      let u: number = k * Math.min(1, input.upper[v]! / at(upperMargins, dz, null));
      let l: number = k * Math.min(1, input.lower[v]! / at(lowerMargins, dz, null));
      if (u + l > 1) {
        const scale: number = 1 / (u + l);
        u *= scale;
        l *= scale;
      }
      upperShare[v] = u;
      lowerShare[v] = l;
    }

    // The helpers and their rows, the left lids' law mirrored on the right.
    const side: "left" | "right" = left ? "left" : "right";
    const upper: AutoMovieSkinHelperBone = `${side}UpperLid`;
    const lower: AutoMovieSkinHelperBone = `${side}LowerLid`;
    const angle: number = contact / HUMAN_LID_LAW.contact;
    // The ratio of this globe's diameter in metres to the reference's in millimetres.
    const metresPerMillimetre: number = (2 * equator) / HUMAN_LID_LAW.globe;
    const mirror = (axis: AutoMovieClinicalAxis): number =>
      left || axis === "flexion" ? 1 : -1;
    const slideRange: IAutoMovieVector3 = {
      x: SLIDE * metresPerMillimetre,
      y: SLIDE * metresPerMillimetre,
      z: SLIDE * metresPerMillimetre,
    };
    const lid = (
      bone: AutoMovieSkinHelperBone,
      terms: readonly IAutoMovieHelperFollowTerm[],
      flexion: { min: number; max: number },
    ): IAutoMovieHelperBone => ({
      bone,
      parent: "head",
      rest: eye.rest,
      axes: LID_AXES,
      constraint: {
        flexion,
        abduction: { min: -contact / 2, max: contact / 2 },
        twist: { min: -contact / 2, max: contact / 2 },
      },
      slide: {
        min: { x: -slideRange.x, y: -slideRange.y, z: -slideRange.z },
        max: slideRange,
      },
      follow: {
        source: eye.bone,
        terms: terms.map(
          (term: IAutoMovieHelperFollowTerm): IAutoMovieHelperFollowTerm => {
            // A source axis the mirror negates swaps the signs' shares.
            const swap: boolean = mirror(term.from) < 0;
            const sign: number = mirror(term.from) * mirror(term.to);
            return {
              from: term.from,
              to: term.to,
              positive: sign * (swap ? term.negative : term.positive),
              negative: sign * (swap ? term.positive : term.negative),
            };
          },
        ),
      },
    });
    // The upper lid closes down past the contact only as far as the lower lid
    // opens; the closure stops both where the margins meet.
    helpers.push(
      {
        ...lid(upper, HUMAN_LID_LAW.follow.upper, { min: -contact, max: 2 * contact }),
        closure: { opposite: lower, axis: "flexion", contact },
      },
      lid(lower, HUMAN_LID_LAW.follow.lower, { min: -2 * contact, max: contact }),
    );
    const suffix: string = left ? "Left" : "Right";
    for (const [name, row] of Object.entries(HUMAN_LID_LAW.channels) as [
      keyof IHumanLidLaw["channels"],
      IHumanLidLaw.IChannel,
    ][])
      for (const [joint, motion] of [
        [upper, row.upper],
        [lower, row.lower],
      ] as const)
        expressionJoints.push({
          channel: `${CHANNELS[name]}${suffix}` as IAutoMovieExpressionJoint["channel"],
          joint,
          flexion: angle * motion.flexion,
          abduction: angle * mirror("abduction") * motion.abduction,
          twist: angle * mirror("twist") * motion.twist,
          ...(motion.slide === null
            ? {}
            : {
                translation: toParent(input.head, {
                  x: metresPerMillimetre * motion.slide.x,
                  y: metresPerMillimetre * motion.slide.y,
                  z: (left ? 1 : -1) * metresPerMillimetre * motion.slide.z,
                }),
              }),
        });
    sides.push({
      eye: eye.bone,
      upper,
      lower,
      centre: eye.centre,
      radius,
      contact,
      equator,
      columnWidth: width,
      marginGap,
      marginShare: MARGIN_SHARE,
      margins: input.margins?.get(Math.sign(cz)),
      vertices,
      gaps,
    });
  }
  return sides.length === 0
    ? null
    : {
        helpers,
        expressionJoints,
        sides,
        upper: upperShare,
        lower: lowerShare,
        influence: input.influence ?? new Map(),
      };
}

/** The channel each law row binds, before its side's suffix. */
const CHANNELS: Record<keyof IHumanLidLaw["channels"], string> = {
  blink: "eyeBlink",
  wide: "eyeWide",
  squint: "eyeSquint",
};

/**
 * The lids turn on the eye's clinical axes: flexion about -Z closes the upper
 * lid, abduction about +X and twist about +Y.
 */
const LID_AXES: IAutoMovieJointAxes = {
  flexion: { x: 0, y: 0, z: -1 },
  abduction: { x: 1, y: 0, z: 0 },
  twist: { x: 0, y: 1, z: 0 },
};

/**
 * Own: the lids' reach from the globe centre, in globe radii; the lid band and
 * its lining lie within 1.5 radii on the specimen.
 */
const REACH: number = 1.75;

/**
 * Own: the width of a margin column, in globe radii, about a millimetre on an
 * adult globe.
 */
const COLUMN: number = 1 / 15;

/**
 * Own: how far off the globe a margin vertex may rest, in globe radii, a
 * millimetre and a half on an adult globe; the margins' posterior edges rest
 * within a millimetre of it.
 */
const NEAR: number = 0.1;

/**
 * Own: the least carried share, of its lid's peak, a margin vertex takes; the
 * shares fall below it only where the lids merge at the canthi.
 */
const MARGIN_SHARE: number = 0.1;

/**
 * ESTIMATE: each slide axis's range, MetaHuman's millimetres; MetaHuman's lid
 * slides stay within half of it across the channels.
 */
const SLIDE: number = 1;

/** A world vector in the head's rest frame. */
function toParent(head: IAutoMovieQuaternion, v: IAutoMovieVector3): IAutoMovieVector3 {
  const { x, y, z, w } = { x: -head.x, y: -head.y, z: -head.z, w: head.w };
  const tx: number = 2 * (y * v.z - z * v.y);
  const ty: number = 2 * (z * v.x - x * v.z);
  const tz: number = 2 * (x * v.y - y * v.x);
  return {
    x: v.x + w * tx + (y * tz - z * ty),
    y: v.y + w * ty + (z * tx - x * tz),
    z: v.z + w * tz + (x * ty - y * tx),
  };
}
