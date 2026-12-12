import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadDome,
  IAutoMovieHumanHeadEarFrame,
  IAutoMovieHumanHeadEarPlate,
  IAutoMovieHumanHeadEarRidge,
  IAutoMovieHumanHeadFeatures,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadPrior,
  IAutoMovieHumanPair,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadDomeAttempt } from "../head-dome/humanHeadDomeAttempt";
import { humanHeadEarFrameOf } from "../head-ear-frame/humanHeadEarFrameOf";
import { humanHeadEarPlateOf } from "../head-ear-plate/humanHeadEarPlateOf";
import { humanHeadEarRidgeOf } from "../head-ear-ridge/humanHeadEarRidgeOf";
import { humanHeadEarRidgePort } from "../head-ear-ridge/humanHeadEarRidgePort";
import { HUMAN_HEAD_PRIOR_PRIOR } from "../head-prior/HUMAN_HEAD_PRIOR_PRIOR";
import { HUMAN_HEAD_EAR_PARTS_INSET } from "./HUMAN_HEAD_EAR_PARTS_INSET";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Both auricles and their parts.
 *
 * @param plan The landmark skeleton.
 * @param mass The actual original head source shared by this composition.
 * @param ears The two auricles' inputs, world mm.
 * @param tops Each auricle's top height, calibration mm, from its published
 *   place over the tragion.
 * @evidence contracts/common.md#principled-implementation Uses the source plate's c-j/p2/sa-sba frame for each own-side ear. The helix offset uses its existing circular section radius and an engine natural-source height bound; the conchal rim projects its long direction into its own plane.
 * @evidence contracts/common.md#clear-and-simple-design Keeps plate placement, four ridge paths and one conchal cut together while returning their original views and explicit parents for the tree.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Adds no anatomical radius, reference displacement, endpoint clamp, private spline or post-join relocation. Failed source preparation remains an error.
 * @evidence contracts/common.md#meaningful-documentation Documents units, own-side inputs, original plate/relief roles, source-envelope scope and unresolved joins; helper prose explains the offset without claiming final attachment.
 * @evidence contracts/performance.md#efficient-algorithms Per side, head/plate readers retain original knot-admission/query costs and ridges prepare linear path sources. Up to sixty-four helix-control bisections invoke scalar extrema queries; concha adds parent admission, O(n log n) site ordering and bounded native contact/plane inverses.
 * @evidence contracts/performance.md#reuse-equivalent-work One frame/plate and prepared guide serve every relief on that side. The helix solve uses the same cumulative-chord/natural-source convention as the emitted ridge axis.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returned feature sources belong to the caller. Only their small path/source records survive; temporary preparations and callbacks have no global owner or cache.
 */
export function humanHeadEarPartsOf(
  plan: IAutoMovieHumanHeadLayout,
  mass: IAutoMovieViewPart,
  ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
  tops?: IAutoMovieHumanPair<number>,
  attempts?: IAutoMovieHumanHeadDome.IAttempt[],
): IAutoMovieHumanHeadFeatures.IFeature[] {
  const prior: IAutoMovieHumanHeadPrior.IEar =
    HUMAN_HEAD_PRIOR_PRIOR.ear;
  const k: number = plan.scale;
  const out: IAutoMovieHumanHeadFeatures.IFeature[] = [];
  for (const sign of [1, -1] as const) {
    const side: string = sign > 0 ? "left" : "right";
    const f: IAutoMovieHumanHeadEarFrame.IFrame =
      humanHeadEarFrameOf(
        plan,
        mass,
        sign,
        sign > 0 ? ears.left : ears.right,
        tops === undefined ? undefined : sign > 0 ? tops.left : tops.right,
      );
    const s: number = f.scale * k;
    const auricle: string = `auricle.${side}`;

    const plate: IAutoMovieHumanHeadEarPlate.IOutput =
      humanHeadEarPlateOf(plan, mass, f, side);
    out.push({
      part: plate.part,
      view: plate.view,
      join: "merge",
      seed: plate.point(plate.tragion, false),
      contact: plate.tragion,
      size: { height: f.length, halfExtent: f.breadth / 2 },
      parent: "head.mass",
      elongated: true,
    });
    const low: number = plate.bottom;
    const high: number = plate.top;
    const end: number = low + (prior.lobeFrom * (high - low)) / 2;
    const helixPath: [number, number, number][] = insetHelix(
      [
        plate.point(plate.attachment, false),
        plate.point(high, true),
        plate.point(plate.attachment, true),
        plate.point(plate.tragion, true),
        plate.point((plate.tragion + end) / 2, true),
        plate.point(end, true),
      ],
      plate,
      (prior.helix[0]! * s) / 2,
    );
    /**
     * A ridge follows the source path; its attachment failure remains
     * visible to the tree.
     */
    function ridge(
      name: string,
      path: [number, number, number][],
      row: readonly number[],
      ports: IAutoMovieHumanHeadEarRidge.IPorts = {},
    ): IAutoMovieHumanHeadEarRidge.IRidge {
      const height: number = (row[0]! * s) / 2;
      const width: number = (row[2]! * s) / 2;
      const source: IAutoMovieHumanHeadEarRidge.IRidge =
        humanHeadEarRidgeOf(
          `${name}.${side}`,
          path,
          plate.normal,
          height,
          width,
          ports,
        );
      out.push({
        part: source,
        join: "merge",
        seed: path[Math.floor(path.length / 2)]!,
        contact: 0,
        size: { height: height * 2, halfExtent: width },
        parent: auricle,
        elongated: true,
      });
      return source;
    }
    ridge("ear.helix", helixPath, prior.helix);
    /**
     * The retained inward distance is a breadth-scaled offset from the
     * posterior path, not a shortened straight oval.
     */
    function inner(a: number, inward: number): [number, number, number] {
      return plate
        .point(a, true)
        .map(
          (v: number, i: number): number => v - inward * plate.across[i]!,
        ) as [number, number, number];
    }
    const offset: number = prior.antihelix[1]! * s;
    const fork: number = (plate.tragion + plate.attachment) / 2;
    const forkPoint: [number, number, number] = inner(fork, offset);
    const antihelix: IAutoMovieHumanHeadEarRidge.IRidge = ridge(
      "ear.antihelix",
      [inner(end, offset), inner(plate.tragion, offset), forkPoint],
      prior.antihelix,
      { end: `ear.fork.${side}` },
    );
    const junction: IAutoMovieHumanHeadEarRidge.IPort =
      humanHeadEarRidgePort(antihelix, `ear.fork.${side}`);
    ridge(
      "ear.crus.superior",
      [
        forkPoint,
        inner((fork + high) / 2, offset),
        inner(high - prior.helix[1]! * s, offset),
      ],
      prior.antihelix,
      { start: junction },
    );
    ridge(
      "ear.crus.inferior",
      [
        forkPoint,
        inner(plate.attachment, offset + prior.helix[1]! * s),
        plate.point(plate.attachment, false),
      ],
      prior.antihelix,
      { start: junction },
    );

    // The concha's rim plane belongs to this source plate. Cho's g-h/b-k
    // dimensions are separate from ear breadth; Zhu's rim-plane-to-floor
    // depth is separate from scalp protrusion. The oval rim and the
    // retained along/width placement below are modelling conventions.
    const c: readonly number[] = prior.concha;
    const along: number = (low + high) / 2 + c[2]! * (high - low);
    const front: [number, number, number] = plate.point(along, false);
    const back: [number, number, number] = plate.point(along, true);
    const outward: [number, number, number] = plate.normal.map(
      (v: number): number =>
        v *
        (plate.normal.reduce(
          (sum: number, x: number, i: number): number => sum + x * f.n[i]!,
          0,
        ) > 0
          ? 1
          : -1),
    ) as [number, number, number];
    const dot: number = f.a.reduce(
      (sum: number, value: number, i: number): number =>
        sum + value * outward[i]!,
      0,
    );
    const projected: [number, number, number] = f.a.map(
      (value: number, i: number): number => value - dot * outward[i]!,
    ) as [number, number, number];
    const norm: number = Math.hypot(...projected);
    if (norm <= 0 || Math.abs(norm) === Infinity)
      throw new Error(
        "Concha long direction has no projection into its own rim plane",
      );
    const conchalAlong: [number, number, number] = projected.map(
      (value: number): number => value / norm,
    ) as [number, number, number];
    const rim: [number, number, number] = front.map(
      (v: number, i: number): number =>
        v + c[1]! * (back[i]! - v) + prior.rim * s * outward[i]!,
    ) as [number, number, number];
    const feminine: boolean = plan.sex === 1;
    const length: number = (feminine ? (sign > 0 ? 27.0 : 27.4) : 28.0) * k;
    const breadth: number =
      (feminine ? (sign > 0 ? 18.2 : 18.1) : sign > 0 ? 18.7 : 18.8) * k;
    const depth: number = (sign > 0 ? 9.65 : 9.53) * k;
    out.push(
      ...part(
        `ear.concha.${side}`,
        auricle,
        "diff",
        rim.map(
          (v: number, i: number): number => v + HUMAN_HEAD_EAR_PARTS_INSET * outward[i]!,
        ) as [number, number, number],
        outward.map((v: number): number => -v) as [number, number, number],
        conchalAlong,
        [length / 2, breadth / 2, length / 2, breadth / 2],
        HUMAN_HEAD_EAR_PARTS_INSET + depth,
        2,
        rim,
        plate.part,
        attempts,
      ),
    );
  }
  return out;
}

/**
 * The plate boundary is the outside rim, not a tube centreline. Offset the
 * retained circular helix inward by its existing radius. The upper source
 * control then solves the exact natural-axis height bound T-R; this is a
 * public anatomical envelope, never a reference or mesh fit. Original guide
 * observations still judge the whole resulting path.
 */
function insetHelix(
  boundary: [number, number, number][],
  plate: IAutoMovieHumanHeadEarPlate.IOutput,
  radius: number,
): [number, number, number][] {
  const middle: number = (plate.top + plate.bottom) / 2;
  const front: [number, number, number] = plate.point(middle, false);
  const back: [number, number, number] = plate.point(middle, true);
  const inside: [number, number, number] = front.map(
    (value: number, i: number): number => (value + back[i]!) / 2,
  ) as [number, number, number];
  const path: [number, number, number][] = boundary.map(
    (
      point: [number, number, number],
      i: number,
    ): [number, number, number] => {
      if (i === 1) return [point[0], point[1] - radius, point[2]];
      const before: [number, number, number] = boundary[Math.max(0, i - 1)]!;
      const after: [number, number, number] =
        boundary[Math.min(boundary.length - 1, i + 1)]!;
      const tangent: [number, number, number] = after.map(
        (value: number, k: number): number => value - before[k]!,
      ) as [number, number, number];
      const n: [number, number, number] = plate.normal;
      const inward: [number, number, number] = [
        n[1] * tangent[2] - n[2] * tangent[1],
        n[2] * tangent[0] - n[0] * tangent[2],
        n[0] * tangent[1] - n[1] * tangent[0],
      ];
      const length: number = Math.hypot(...inward);
      if (length <= 0)
        throw new Error("Helix boundary has no inward path direction");
      const sign: number =
        inward.reduce(
          (sum: number, value: number, k: number): number =>
            sum + value * (inside[k]! - point[k]!),
          0,
        ) >= 0
          ? 1
          : -1;
      return point.map(
        (value: number, k: number): number =>
          value + (sign * radius * inward[k]!) / length,
      ) as [number, number, number];
    },
  );
  function maximum(): number {
    const stations: number[] = [0];
    for (let i: number = 1; i < path.length; i++)
      stations.push(
        stations[i - 1]! +
          Math.hypot(
            ...path[i]!.map(
              (value: number, k: number): number =>
                value - path[i - 1]![k]!,
            ),
          ),
      );
    const sourceResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create({
        knots: path.map(
          (
            point: [number, number, number],
            i: number,
          ): IAutoMovieViewPart.IKnot => ({
            site: `helix.path.${i}`,
            station: stations[i]!,
            value: point[1],
          }),
        ),
      });
    if (!sourceResult.success)
      throw new Error(`Helix height source: ${humanResultReason(sourceResult)}`);
    const source: IAutoMovieViewOutline.IOutline = sourceResult.value;
    return Math.max(
      ...[...stations, ...AutoMovieEngineViewOutline.criticalStations(source)].map(
        (station: number): number => {
          const valueResult = AutoMovieEngineViewOutlineRead.value(
            source,
            station,
          );
          if (!valueResult.success)
            throw new Error(`Helix height source: ${humanResultReason(valueResult)}`);
          return valueResult.value;
        },
      ),
    );
  }
  const limit: number = plate.top - radius;
  if (maximum() > limit) {
    let high: number = path[1]![1];
    let low: number = Math.max(
      ...path
        .filter((_: [number, number, number], i: number): boolean => i !== 1)
        .map((point: [number, number, number]): number => point[1]),
    );
    path[1]![1] = low;
    if (maximum() > limit)
      throw new Error(
        "Helix source cannot fit its declared upper envelope with the retained neighbours",
      );
    for (let i: number = 0; i < 64; i++) {
      const middle: number = (low + high) / 2;
      path[1]![1] = middle;
      if (maximum() > limit) high = middle;
      else low = middle;
    }
    path[1]![1] = low;
  }
  return path;
}

/**
 * One ear part.
 */
function part(
  name: string,
  parent: string,
  join: "merge" | "diff",
  origin: [number, number, number],
  outward: [number, number, number],
  along: [number, number, number],
  extents: [number, number, number, number],
  height: number,
  profile: number,
  seed: [number, number, number],
  host?: IAutoMovieViewPart,
  attempts?: IAutoMovieHumanHeadDome.IAttempt[],
): IAutoMovieHumanHeadFeatures.IFeature[] {
  const h: number = Math.max(HUMAN_HEAD_EAR_PARTS_INSET + 0.5, height);
  const e: [number, number, number, number] = extents.map((x: number): number =>
    Math.max(0.5, Math.abs(x)),
  ) as [number, number, number, number];
  const source: IAutoMovieHumanHeadDome.IPart | null =
    humanHeadDomeAttempt(
      {
        name,
        origin,
        outward,
        along,
        extents: e,
        height: h,
        profile,
        shoulder: AutoMovieEngineViewSection.ELLIPSE,
      },
      host,
      seed,
      attempts,
    );
  return source === null
    ? []
    : [
        {
          part: source,
          join,
          seed,
          contact:
            source.attachment === null || source.attachment.parameter === null
              ? HUMAN_HEAD_EAR_PARTS_INSET
              : source.stations.at(-1)! - h + source.attachment.parameter,
          size: {
            height: h - HUMAN_HEAD_EAR_PARTS_INSET,
            halfExtent: Math.min(...e),
          },
          parent,
          ...(host === undefined ? {} : { material: host }),
          ...(source.attachment === null
            ? {}
            : { attachment: source.attachment }),
          elongated: Math.max(...e) > 2 * Math.min(...e),
        },
      ];
}
