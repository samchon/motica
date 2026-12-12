import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewLoft,
} from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandProfile,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionPort,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieSolidSurface,
  IAutoMovieViewLoft,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanSegmentFrameToLocal } from "../../kinematics/segment-frame/humanSegmentFrameToLocal";
import { humanSegmentFrameToLocalDirection } from "../../kinematics/segment-frame/humanSegmentFrameToLocalDirection";
import type { IHumanEyePlacement } from "../eye-construction/IHumanEyePlacement";
import type { IHumanEyelidPortParams } from "./IHumanEyelidPortParams";
import { deriveHumanEyelidPocketLoop } from "./deriveHumanEyelidPocketLoop";
import { humanEyelidMarginShelfProfiles } from "./humanEyelidMarginShelfProfiles";
import { humanEyelidPortBand } from "./humanEyelidPortBand";
import { prepareHumanTarsalFraction } from "./prepareHumanTarsalFraction";
import { sampleHumanEyelidArches } from "./sampleHumanEyelidArches";

/**
 * Attach bilateral eyelid ports from injected frontal ciliary-arch and tarsal
 * margin shelf parameters onto the head wall and paired orbital pockets.
 *
 * Geometric pipeline:
 * 1. Scale the injected frontal ciliary outline by the placed medial-to-lateral
 *    canthal span over `params.referenceCanthalSpanMm` using sampling-invariant
 *    monotone cubic Hermite arches with rational conic canthal fillets.
 * 2. Derive the Newton projection seed directly from the eye origin's nearest
 *    station and local axis tangent on `trunk.axis`, then project every
 *    host-arch point onto the anterior hemisphere (`det > 0`) of the head wall.
 * 3. Express the projected host loop as a bounding-box-normalized star-shaped
 *    radial profile (`shape`) about its chart centre, derive the posterior
 *    conjunctival outline either from `params.pocketArches` or by outward
 *    differential-geometric offset (`deriveHumanEyelidPocketLoop`) from
 *    `params.marginShelf`, and bracket each column's orbital pocket rail by
 *    30-step bisection along the anterior pocket hemisphere.
 * 4. When `params.marginShelf` is supplied, use local per-column ribbons
 *    (`ribbons: "column"`) and attach C2 upper/lower tarsal margin shelf
 *    cross-profiles (`humanEyelidMarginShelfProfiles`) fading smoothly to zero
 *    at both canthal commissures.
 *
 * Provisional limitations: isotropic scaling from `referenceCanthalSpanMm` and
 * specimen-calibrated frontal ciliary tables (`hostArches`, `rimCentreMm`) are
 * immature starting points (`Own` / `ESTIMATE`) pending full orbital-landmark
 * and globe-tangent lid generation.
 */
export function attachHumanEyelidPort(
  placed: IHumanEyePlacement,
  host: IAutoMovieConstructionNode,
  trunk: IAutoMovieViewPart,
  pockets: readonly [IAutoMovieViewPart, IAutoMovieViewPart],
  params: IHumanEyelidPortParams,
): IAutoMovieConstructionNode {
  if (!(params.referenceCanthalSpanMm > 0))
    throw new Error("eyelid port requires positive referenceCanthalSpanMm");
  if (!Number.isInteger(params.columns) || params.columns < 3)
    throw new Error("eyelid port requires an integer columns count of at least 3");
  if (!Number.isInteger(params.rows) || params.rows < 1)
    throw new Error("eyelid port requires a positive integer rows count");
  if (!(params.railScanMm > 0))
    throw new Error("eyelid port requires positive railScanMm");
  if (trunk.stations.length < 2)
    throw new Error("eyelid port requires a lofted trunk with at least two stations");
  if (params.pocketArches === undefined && params.marginShelf === undefined)
    throw new Error(
      "eyelid port requires either pocketArches or marginShelf parameters",
    );
  const head: IAutoMovieHumanSegmentFrame | undefined =
    placed.frames.get("head");
  const eye: IAutoMovieHumanSegmentFrame | undefined = placed.frames.get("eye");
  const surface: IAutoMovieSolidSurface | null =
    AutoMovieEngineViewLoft.create(trunk).surface;
  if (head === undefined || eye === undefined || surface === null)
    throw new Error(
      "eyelid port requires head and eye frames and a lofted trunk",
    );
  const frontal: IAutoMovieHumanSegmentFrame = {
    origin: eye.origin,
    axes: head.axes,
  };
  const inner: AutoMovieVector3Tuple = placed.point("endocanthion");
  const outer: AutoMovieVector3Tuple = placed.point("exocanthion");
  const span: number = AutoMovieEngineSolidVector.dot(
    AutoMovieEngineSolidVector.sub(outer, inner),
    head.axes[2],
  );
  if (!(span > 0))
    throw new Error("eyelid port requires positive medial-to-lateral canthal span");
  const scale: number = span / params.referenceCanthalSpanMm;
  const seed: AutoMovieVector2Tuple = deriveProjectionSeed(trunk, eye.origin);

  const samplesPerArch: number = 128;
  const hostPoly: AutoMovieVector2Tuple[] = sampleHumanEyelidArches(
    params.hostArches,
    samplesPerArch,
  );
  const tarsal: ((z: number) => number) | undefined =
    params.marginShelf === undefined ? undefined : prepareHumanTarsalFraction(hostPoly);
  const pocketPoly: AutoMovieVector2Tuple[] =
    params.pocketArches !== undefined
      ? sampleHumanEyelidArches(params.pocketArches, samplesPerArch)
      : deriveHumanEyelidPocketLoop(hostPoly, params.marginShelf!, tarsal!);
  const located: AutoMovieVector2Tuple[] = hostPoly.map(
    ([dZ, dY]: AutoMovieVector2Tuple): AutoMovieVector2Tuple =>
      project(surface, frontal, [dY * scale, dZ * scale], seed).chart,
  );
  const stations: number[] = located.map(
    ([s]: AutoMovieVector2Tuple): number => s,
  );
  const phases: number[] = located.map(
    ([, p]: AutoMovieVector2Tuple): number => p,
  );
  const lo: AutoMovieVector2Tuple = [
    Math.min(...stations),
    Math.min(...phases),
  ];
  const hi: AutoMovieVector2Tuple = [
    Math.max(...stations),
    Math.max(...phases),
  ];
  const centre: AutoMovieVector2Tuple = [
    (lo[0] + hi[0]) / 2,
    (lo[1] + hi[1]) / 2,
  ];
  const semi: AutoMovieVector2Tuple = [
    (hi[0] - lo[0]) / 2,
    (hi[1] - lo[1]) / 2,
  ];
  if (!(semi[0] > 0 && semi[1] > 0))
    throw new Error("projected eyelid outline has degenerate chart extent");
  const ellipse: AutoMovieVector2Tuple[] = located.map(
    ([s, t]: AutoMovieVector2Tuple): AutoMovieVector2Tuple => [
      (s - centre[0]) / semi[0],
      (t - centre[1]) / semi[1],
    ],
  );
  // Lateral canthus is index 0; medial canthus is index samplesPerArch.
  const lateralClockRad: number = Math.atan2(ellipse[0]![1], ellipse[0]![0]);
  const medialClockRad: number = Math.atan2(
    ellipse[samplesPerArch]![1],
    ellipse[samplesPerArch]![0],
  );
  const clocks: number[] = Array.from(
    { length: params.columns },
    (_: unknown, k: number): number => (2 * Math.PI * k) / params.columns,
  );
  const shelf: [number, number][] = [];
  const shape: number[] = clocks.map((angle: number): number => {
    const { radius, from, share } = radial(ellipse, [
      Math.cos(angle),
      Math.sin(angle),
    ]);
    if (tarsal !== undefined) {
      const a: number = hostPoly[from]![0];
      const b: number = hostPoly[(from + 1) % hostPoly.length]![0];
      // Use the same frontal taper as the tarsal recess. Chart clocks do
      // not measure the material available on a narrow canthal fillet.
      shelf.push([angle, tarsal(a + share * (b - a))]);
    }
    return radius;
  });
  const shelfProfiles: IAutoMovieConstructionBandProfile[] =
    params.marginShelf === undefined
      ? []
      : humanEyelidMarginShelfProfiles(
          params.marginShelf,
          lateralClockRad,
          medialClockRad,
          scale,
          shelf,
        );
  const middle: AutoMovieVector2Tuple = [
    params.rimCentreMm[0] * scale,
    params.rimCentreMm[1] * scale,
  ];
  const pocketCentred: AutoMovieVector2Tuple[] = pocketPoly.map(
    ([dZ, dY]: AutoMovieVector2Tuple): AutoMovieVector2Tuple => [
      (dY - params.rimCentreMm[0]) * scale,
      (dZ - params.rimCentreMm[1]) * scale,
    ],
  );

  let root: IAutoMovieConstructionNode = host;
  for (const [index, pocket] of pockets.entries()) {
    const side: 1 | -1 = index === 0 ? 1 : -1;
    const lofted: IAutoMovieViewLoft.IResult =
      AutoMovieEngineViewLoft.create(pocket);
    const wall: IAutoMovieSolidSurface | null = lofted.surface;
    const chain: IAutoMovieLoftChain | null = lofted.chain;
    if (wall === null || chain === null)
      throw new Error("orbital pocket does not loft");
    const end: number = chain.layers.at(-1)!.y;
    const first: number = chain.layers[0]!.y;
    const origin: AutoMovieVector3Tuple = [
      eye.origin[0],
      eye.origin[1],
      side * eye.origin[2],
    ];
    function read(station: number, phase: number): AutoMovieVector2Tuple {
      const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        wall!.jet(station, phase).p,
        origin,
      );
      const y: number =
        AutoMovieEngineSolidVector.dot(d, head!.axes[1]) - middle[0];
      const z: number =
        side * AutoMovieEngineSolidVector.dot(d, head!.axes[2]) - middle[1];
      const r: number = Math.hypot(y, z);
      const dir: AutoMovieVector2Tuple = r > 1e-12 ? [y / r, z / r] : [1, 0];
      return [r, radial(pocketCentred, dir).radius];
    }
    const rails: number[] = clocks.map((phase: number): number => {
      const scan: number[] = [];
      for (
        let s: number = end - params.railScanMm / 10;
        s > first;
        s -= params.railScanMm
      )
        scan.push(s);
      function excess(station: number): number {
        const [reach, rim]: AutoMovieVector2Tuple = read(station, phase);
        return reach - rim;
      }
      const outside: number = scan.findIndex(
        (s: number): boolean => excess(s) > 0,
      );
      if (outside <= 0)
        throw new Error("orbital pocket does not reach its rim outline");
      let a: number = scan[outside - 1]!;
      let b: number = scan[outside]!;
      for (let k: number = 0; k < 30; ++k) {
        const m: number = (a + b) / 2;
        if (excess(m) > 0) b = m;
        else a = m;
      }
      return (end - (a + b) / 2) / 1000;
    });
    const port: IAutoMovieConstructionPort = {
      type: "port",
      name: "cut." + pocket.name,
      host: root,
      hostFace: trunk.name,
      loop: {
        centre: { station: centre[0] / 1000, phase: side * centre[1] },
        semi: { stationMetres: semi[0] / 1000, phaseRadians: semi[1] },
        sense: side,
        shape,
      },
      band: humanEyelidPortBand(pocket.name),
      part: { type: "source", name: pocket.name, source: pocket.name },
      partFace: pocket.name,
      recess: true,
      partEnd: "top",
      rail: rails[0]!,
      rails,
      correspondence: "length",
      ...(params.marginShelf !== undefined ? { ribbons: "column" as const } : {}),
      ...(shelfProfiles.length > 0 ? { profiles: shelfProfiles } : {}),
      count: params.columns,
      rows: params.rows,
    };
    root = port;
  }
  return root;
}

function deriveProjectionSeed(
  trunk: IAutoMovieViewPart,
  eyeOrigin: AutoMovieVector3Tuple,
): AutoMovieVector2Tuple {
  const minStation: number = trunk.stations[0]!;
  const maxStation: number = trunk.stations.at(-1)!;
  let bestStation: number = minStation;
  let bestDistSq: number = Infinity;
  for (const s of trunk.stations) {
    const diff: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      eyeOrigin,
      trunk.axis.at(s).origin,
    );
    const distSq: number = AutoMovieEngineSolidVector.dot(diff, diff);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestStation = s;
    }
  }
  const halfStep: number = Math.min(0.5, (maxStation - minStation) * 0.25);
  const sA: number = Math.max(minStation, bestStation - halfStep);
  const sB: number = Math.min(maxStation, bestStation + halfStep);
  const span: number = sB - sA;
  let station: number = bestStation;
  if (span > 0) {
    const tangent: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sub(
        trunk.axis.at(sB).origin,
        trunk.axis.at(sA).origin,
      ),
      1 / span,
    );
    const tangentSq: number = AutoMovieEngineSolidVector.dot(tangent, tangent);
    if (tangentSq > 0) {
      const offset: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        eyeOrigin,
        trunk.axis.at(bestStation).origin,
      );
      const rawStation: number =
        bestStation +
        AutoMovieEngineSolidVector.dot(offset, tangent) / tangentSq;
      station = Math.min(Math.max(rawStation, minStation), maxStation);
    }
  }
  const frame: IAutoMovieLoftSectionFrame = trunk.axis.at(station);
  const local: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    eyeOrigin,
    frame.origin,
  );
  const phase: number = Math.atan2(
    AutoMovieEngineSolidVector.dot(local, frame.v),
    AutoMovieEngineSolidVector.dot(local, frame.u),
  );
  return [station, phase];
}

function project(
  surface: IAutoMovieSolidSurface,
  frontal: IAutoMovieHumanSegmentFrame,
  target: AutoMovieVector2Tuple,
  seed: AutoMovieVector2Tuple,
): { chart: AutoMovieVector2Tuple; point: AutoMovieVector3Tuple } {
  let station: number = seed[0];
  let phase: number = seed[1];
  for (let iteration: number = 0; iteration < 14; ++iteration) {
    const jet: IAutoMovieSolidSurface.IJet = surface.jet(station, phase);
    const [, y, z]: AutoMovieVector3Tuple = humanSegmentFrameToLocal(
      frontal,
      jet.p,
    );
    const dy: number = y - target[0];
    const dz: number = z - target[1];
    if (Math.hypot(dy, dz) < 1e-7) return { chart: [station, phase], point: jet.p };
    const [, uy, uz]: AutoMovieVector3Tuple = humanSegmentFrameToLocalDirection(
      frontal,
      jet.u,
    );
    const [, vy, vz]: AutoMovieVector3Tuple = humanSegmentFrameToLocalDirection(
      frontal,
      jet.v,
    );
    // Require positive Jacobian orientation to stay on the anterior facial hemisphere.
    const determinant: number = uy * vz - uz * vy;
    if (!(determinant > 0)) break;
    station -= (dy * vz - dz * vy) / determinant;
    phase -= (uy * dz - uz * dy) / determinant;
  }
  throw new Error("eyelid outline did not project onto the head surface");
}

function radial(
  loop: readonly AutoMovieVector2Tuple[],
  direction: AutoMovieVector2Tuple,
): { radius: number; from: number; share: number } {
  function cross(
    a: AutoMovieVector2Tuple,
    b: AutoMovieVector2Tuple,
  ): number {
    return a[0] * b[1] - a[1] * b[0];
  }
  let hit: { radius: number; from: number; share: number } | null = null;
  for (const [i, a] of loop.entries()) {
    const b: AutoMovieVector2Tuple = loop[(i + 1) % loop.length]!;
    const edge: AutoMovieVector2Tuple = [b[0] - a[0], b[1] - a[1]];
    const divisor: number = cross(direction, edge);
    if (Math.abs(divisor) < 1e-10) continue;
    const radius: number = cross(a, edge) / divisor;
    const share: number = cross(a, direction) / divisor;
    if (!(radius > 0 && share >= 0 && share < 1)) continue;
    if (hit !== null)
      throw new Error("eyelid outline is not star-shaped about its rim centre");
    hit = { radius, from: i, share };
  }
  if (hit === null) throw new Error("eyelid outline misses its guide ray");
  return hit;
}
