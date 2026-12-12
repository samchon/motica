import {
  AutoMovieEngineConstruction,
  AutoMovieEngineMeshCrossingQuery as Crossing,
  AutoMovieEngineSkinning,
  AutoMovieEngineSolidVector as Vector,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewLoft,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieBone,
  IAutoMovieCaptureInstant,
  IAutoMovieConstructionRealization,
  IAutoMovieHelperPose,
  IAutoMovieHumanMouthConstruction,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieHumanSkinInstance,
  IAutoMovieHumanSkinInstanceUpdateResult,
  IAutoMovieMesh,
  IAutoMovieMeshCrossing,
  IAutoMovieResolvedBone,
  IAutoMovieSignedMeshQueryHit,
  IAutoMovieSolidSurface,
  IAutoMovieVector3,
  IAutoMovieViewPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import {
  AutoMovieRenderPreparedModel,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderPreparedModel,
} from "@automovie/render";
import * as THREE from "three";
import { describe, test } from "vitest";

import { buildHumanCaptureVisemeMatrix } from "../../../capture/buildHumanCaptureVisemeMatrix";
import { HUMAN_CAPTURE_TONGUE_POSES } from "../../../capture/HUMAN_CAPTURE_TONGUE_POSES";
import { HUMAN_CAPTURE_VISEMES } from "../../../capture/viseme/HUMAN_CAPTURE_VISEMES";
import { prepareHumanVisemeInspection } from "../../../capture/viseme/prepareHumanVisemeInspection";
import { prepareHumanSkin } from "../../skin-rig/prepareHumanSkin";
import { createHumanSkinTubeFrames } from "../../test/skin-rig/createHumanSkinTubeFrames";
import { prepareHumanMouthLiningQuery } from "../../skin-rig/prepareHumanMouthLiningQuery";
import { readHumanMouthRimSides } from "../../skin-rig/readHumanMouthRimSides";
import { HUMAN_MOUTH_CLOSED } from "../mouth/HUMAN_MOUTH_CLOSED";
import { humanMouthContactAt } from "../mouth/humanMouthContactAt";
import { humanMouthVestibuleWall } from "../mouth/humanMouthVestibuleWall";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { humanTonguePosePrepare } from "../tongue-pose/humanTonguePosePrepare";
import type { IHumanMouthConstructionParams } from "./IHumanMouthConstructionParams";
import type { IHumanMouthPlacement } from "./IHumanMouthPlacement";
import type { IHumanMouthPiece } from "./IHumanMouthPiece";
import { cutHumanMouth } from "./cutHumanMouth";
import { humanMouthLingualCurve } from "./humanMouthLingualCurve";
import { humanMouthParts } from "./humanMouthParts";
import { humanToothCrownSections } from "./humanToothCrownSections";
import { prepareHumanMouthParts } from "./prepareHumanMouthParts";

/**
 * A synthetic adult head, millimetres, +X forward, +Y up, +Z right: an elliptic wall about a vertical axis from the
 * menton at height -45 to 35, 60 mm behind the axis and from 55 to 65 mm half wide. Its front runs through the chin,
 * the lower lip, the lips' valley at the stomion, height 0 and 84 mm forward, the upper lip and the subnasale at height
 * 20. The lips stand 6 to 8 mm ahead of the stomion, as an adult's do, so the teeth, a lip's thickness behind the upper
 * lip, stand a few millimetres behind the rim.
 */
const PROFILE: readonly [number, number][] = [
  [-45, 78],
  [-35, 84],
  [-25, 86],
  [-17, 83],
  [-9, 90],
  [-5, 89.5],
  [-2, 87.6],
  [0, 84],
  [2, 87.6],
  [4.5, 91.4],
  [8, 92],
  [12, 90],
  [16, 87],
  [20, 85.5],
  [26, 87],
  [35, 88],
];
const FLOOR: number = -45;

function outline(name: string, knots: readonly [number, number][]): IAutoMovieViewPart.IOutline {
  return {
    knots: knots.map(
      ([station, value], i: number): IAutoMovieViewPart.IKnot => ({ site: `${name}.${i}`, station, value }),
    ),
  };
}

function face(): IAutoMovieViewPart {
  const stations: number[] = PROFILE.map(([y]): number => y - FLOOR);
  const top: number = stations.at(-1)!;
  const width: [number, number][] = [
    [0, 55],
    [top, 65],
  ];
  return {
    name: "face",
    axis: AutoMovieEngineViewAxis.straight([0, FLOOR, 0], [1, 0, 0], [0, 0, 1]),
    stations,
    front: {
      positive: outline("front", PROFILE.map(([y, x]): [number, number] => [y - FLOOR, x])),
      negative: outline("back", [
        [0, -60],
        [top, -60],
      ]),
    },
    side: {
      positive: outline("right", width),
      negative: outline("left", width.map(([s, w]): [number, number] => [s, -w])),
    },
    fullness: {
      kind: "shoulder",
      shoulder: outline("shoulder", [
        [0, AutoMovieEngineViewSection.ELLIPSE],
        [top, AutoMovieEngineViewSection.ELLIPSE],
      ]),
    },
    order: 16,
    samples: 64,
  };
}

const LANDMARKS: ReadonlyMap<string, AutoMovieVector3Tuple> = new Map([
  ["stomion", [84, 0, 0]],
  ["cheilion", [78, 0, 25]],
  ["labraleInferius", [90, -9, 0]],
  ["subnasale", [85.5, 20, 0]],
  ["cervical", [40, -45, 0]],
  ["globe", [62, 70, 32]],
]);

const PLACEMENT: IHumanMouthPlacement = {
  point: (name: string): AutoMovieVector3Tuple => {
    const p: AutoMovieVector3Tuple | undefined = LANDMARKS.get(name);
    if (p === undefined) throw new Error(`missing landmark ${name}`);
    return p;
  },
  // The face's own chart: station up from the floor, u forward and v = u x t right.
  chart: (p: readonly number[]) => ({ station: p[1]! - FLOOR, u: p[0]!, v: p[2]! }),
};

const PARAMS: IHumanMouthConstructionParams = {
  sex: 0,
  mentonStationMm: 0,
  contactSamples: 8,
  valleyReachMm: 6,
  sac: {
    stepMm: 0.5,
    shoulder: 0.8,
    domeClearanceMm: 2,
    domeShares: [1, 0.7, 0.5, 0.35, 0.25, 0.16, 0.1, 0.06, 0.03, 0.012],
    archStepMm: 2,
    order: 16,
    samples: 64,
  },
  // 32 rails resolve the step where the sac's sides stop reaching the vestibule wall, 16 rang past its front pole. The
  // collar reaches past where the face's valley turns convex over each lip, 2.4 mm out on this face's upper lip.
  port: { rails: 32, columns: 64, collarMm: [0.15, 0.3, 0.5, 0.75, 1.05, 1.4, 1.8, 2.25, 2.7, 3.2] },
  partStepMm: 0.5,
  partChordMm: 0.2,
};


interface ICut {
  mouth: IAutoMovieHumanMouthConstruction.IOutput;
  real: IAutoMovieConstructionRealization.IRealization;
  /** Vertex positions, mm. */
  point: (v: number) => AutoMovieVector3Tuple;
  /** Each vertex's owner's name. */
  owner: (v: number) => string;
  /** Each triangle's surface: the band or the sac where it has a vertex there, else the face. */
  surface: string[];
  /** Triangles by edge `a/b`, `a < b`. */
  edges: Map<string, number[]>;
}

function cut(): ICut {
  const sources: Map<string, IAutoMovieViewPart> = new Map([["face", face()]]);
  const { node, mouth } = cutHumanMouth(
    PLACEMENT,
    { type: "source", name: "face", source: "face" },
    "face",
    sources,
    PARAMS,
  );
  const real: IAutoMovieConstructionRealization.IRealization = AutoMovieEngineConstruction.realize(
    { name: "head", root: node },
    { chord: 0.0005, sources },
  );
  const { positions, indices, coordinates, owners } = real.mesh;
  const owner = (v: number): string => owners[coordinates[3 * v]!]!;
  const surface: string[] = [];
  const edges: Map<string, number[]> = new Map();
  for (let t: number = 0; t < indices.length / 3; ++t) {
    const tri: number[] = [indices[3 * t]!, indices[3 * t + 1]!, indices[3 * t + 2]!];
    const named: string[] = tri.map(owner);
    surface.push(named.includes("band.mouth") ? "band.mouth" : named.includes("mouth.sac") ? "mouth.sac" : named[0]!);
    for (let k: number = 0; k < 3; ++k) {
      const a: number = tri[k]!;
      const b: number = tri[(k + 1) % 3]!;
      const key: string = a < b ? `${a}/${b}` : `${b}/${a}`;
      (edges.get(key) ?? edges.set(key, []).get(key)!).push(t);
    }
  }
  return {
    mouth,
    real,
    point: (v: number): AutoMovieVector3Tuple => [
      1000 * positions[3 * v]!,
      1000 * positions[3 * v + 1]!,
      1000 * positions[3 * v + 2]!,
    ],
    owner,
    surface,
    edges,
  };
}

/** Distances along a ray from a point at which it crosses the given triangles, mm. */
function crossings(
  made: ICut,
  triangles: readonly number[],
  p: AutoMovieVector3Tuple,
  dir: AutoMovieVector3Tuple,
): number[] {
  const { indices } = made.real.mesh;
  const found: number[] = [];
  for (const t of triangles) {
    const a = made.point(indices[3 * t]!);
    const e1 = Vector.sub(made.point(indices[3 * t + 1]!), a);
    const e2 = Vector.sub(made.point(indices[3 * t + 2]!), a);
    const h = Vector.cross(dir, e2);
    const det: number = Vector.dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const o = Vector.sub(p, a);
    const u: number = Vector.dot(o, h) / det;
    if (u < 0 || u > 1) continue;
    const q = Vector.cross(o, e1);
    const v: number = Vector.dot(dir, q) / det;
    if (v < 0 || u + v > 1) continue;
    const along: number = Vector.dot(e2, q) / det;
    if (along > 0) found.push(along);
  }
  return found;
}

/** The aperture: the edges the skin shares with the band, as one cycle of rim vertices, or none where they are not one. */
function aperture(made: ICut): number[] | null {
  const next: Map<number, number[]> = new Map();
  for (const [key, triangles] of made.edges) {
    const kinds: string[] = triangles.map((t: number): string => made.surface[t]!);
    if (!(kinds.includes("face") && kinds.includes("band.mouth"))) continue;
    const [a, b] = key.split("/").map(Number) as [number, number];
    (next.get(a) ?? next.set(a, []).get(a)!).push(b);
    (next.get(b) ?? next.set(b, []).get(b)!).push(a);
  }
  if (next.size === 0 || [...next.values()].some((n: number[]): boolean => n.length !== 2)) return null;
  const start: number = next.keys().next().value!;
  const cycle: number[] = [start];
  let [previous, at] = [start, next.get(start)![0]!];
  while (at !== start) {
    cycle.push(at);
    const [x, y] = next.get(at)!;
    [previous, at] = [at, x === previous ? y! : x!];
  }
  return cycle.length === next.size ? cycle : null;
}

describe("cutHumanMouth", (): void => {
  const made: ICut = cut();
  const parts: IAutoMovieViewPart[] = humanMouthParts(made.mouth.mouth, PARAMS.partStepMm);

  /**
   * @evidence contracts/development/testing.md#independent-expectations The vestibule must leave a lining thickness in front of the attached gum. Measure from the surface of the built gum at each anterior tooth, independent of the rail's sweep.
   * @evidence contracts/development/testing.md#behavioral-verification The old rail cleared the lateral incisor's gum by only 0.56 mm and the canine's by 0.33 mm. A receding inner lip then crossed the lateral incisor at maximum opening.
   */
  test("the anterior rail clears the upper gum from the midline to the canine", (): void => {
    const mouth = made.mouth.mouth;
    for (const tooth of mouth.teeth) {
      if (tooth.jaw !== "upper" || tooth.neck[2] < 0) continue;
      const cover: number = (tooth.crown.depth + HUMAN_MOUTH_PRIOR_MUCOSA) / 2;
      const x: number = tooth.neck[0] + tooth.out[0] * cover;
      const z: number = tooth.neck[2] + tooth.out[2] * cover;
      const clearance: number = humanMouthVestibuleWall(mouth, z) - x;
      assert.ok(clearance >= HUMAN_MOUTH_PRIOR_MUCOSA - 1e-9, `${tooth.name} gum clearance ${clearance} mm`);
      if (tooth.name.endsWith(".canine")) break;
    }
  });
  const band: IAutoMovieSolidSurface = made.real.surfaces.find((s: IAutoMovieSolidSurface): boolean => s.name === "band.mouth")!;
  const rim: number[] = aperture(made) ?? [];

  test("opens the skin in one closed loop along the lips' contact line", (): void => {
    assert.deepEqual(made.real.diagnostics, []);
    assert.equal(rim.length, PARAMS.port.columns);
    // The rim reaches the cheilia and follows the contact line, its middle at the stomion.
    const points: AutoMovieVector3Tuple[] = rim.map(made.point);
    const reach: number = Math.max(...points.map((p: AutoMovieVector3Tuple): number => Math.abs(p[2])));
    assert.ok(Math.abs(reach - 25) < 0.05, `rim reaches ${reach} mm`);
    for (const p of points)
      assert.ok(Math.abs(p[1] - humanMouthContactAt(made.mouth.mouth, p[2])) < 0.1, `rim at ${p} off the contact line`);
  });

  test("closes the lips on the contact line, each rim the closed offset off it, their linings leaving it together", (): void => {
    // Clock 0 is up the face and pi down it; a column's opposite on the other lip is at pi - clock. Both linings leave their
    // rims along the crease, back into the head, so they part only at second order behind the rims.
    for (let k: number = 0; k < PARAMS.port.columns / 4; ++k) {
      const c: number = (2 * Math.PI * k) / PARAMS.port.columns;
      const gap: number = Vector.norm(Vector.sub(band.jet(0, c).p, band.jet(0, Math.PI - c).p));
      assert.ok(gap <= 2 * HUMAN_MOUTH_CLOSED + 1e-6, `clock ${c}: lips ${gap} mm apart`);
      if (k === 0) assert.ok(Math.abs(gap - 2 * HUMAN_MOUTH_CLOSED) < 1e-6, `the lips stand ${gap} mm apart at the middle`);
      for (const clock of [c, Math.PI - c]) {
        const leaving = Vector.unit(band.jet(0, clock).u)!;
        assert.ok(Vector.dot(leaving, [-1, 0, 0]) > 1 - 1e-9, `clock ${clock}: the lining leaves along ${leaving}`);
      }
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Read the registered sides on the realized port with the actual band triangulation.
   * @evidence contracts/development/testing.md#independent-expectations Opposite samples have the same lateral chart position. The higher sample belongs to the upper lip even next to a corner.
   */
  test("opposite rims keep distinct sides up to both commissures", (): void => {
    const { indices, coordinates, owners }: IAutoMovieConstructionRealization.IRealization["mesh"] = made.real.mesh;
    const crease: Map<number, number> = new Map();
    const sides: Int8Array = readHumanMouthRimSides(indices, coordinates, owners, crease);
    assert.equal(crease.size, rim.length);
    for (const [v, host] of crease) {
      const clock: number = coordinates[3 * v + 2]!;
      const gap: number = Vector.norm(Vector.sub(made.point(host), band.jet(0, clock).p));
      assert.ok(gap < 1e-6, `column ${clock} leaves its host by ${gap} mm`);
    }
    const right: number = rim.indexOf(rim.reduce((a: number, b: number): number =>
      made.point(a)[2] > made.point(b)[2] ? a : b,
    ));
    const failures: string[] = [];
    for (let i: number = 1; i < rim.length / 2; ++i) {
      const a: number = rim[(right + i) % rim.length]!;
      const b: number = rim[(right + rim.length - i) % rim.length]!;
      const side: number = Math.sign(made.point(a)[1] - made.point(b)[1]);
      if (!side || sides[a] !== side || sides[b] !== -side)
        failures.push(`pair ${a}/${b} expected ${side}/${-side}, got ${sides[a]}/${sides[b]}`);
    }
    assert.deepEqual(failures, []);
  });

  test("lines the mouth watertight from the rim", (): void => {
    for (const [key, triangles] of made.edges) {
      const lining: boolean = triangles.some((t: number): boolean => made.surface[t] !== "face");
      if (lining) assert.equal(triangles.length, 2, `lining edge ${key} bounds ${triangles.length} triangles`);
      else assert.ok(triangles.length <= 2, `skin edge ${key} bounds ${triangles.length} triangles`);
    }
    // The skin is open only at the wall's ends.
    const top: number = PROFILE.at(-1)![0];
    for (const [key, triangles] of made.edges) {
      if (triangles.length !== 1) continue;
      for (const v of key.split("/").map(Number)) {
        const y: number = made.point(v)[1];
        assert.ok(Math.abs(y - FLOOR) < 1e-6 || Math.abs(y - top) < 1e-6, `open edge ${key} at height ${y}`);
      }
    }
  });

  test("runs each lip's skin convex from the rim to the face, the rims recessed to where the lips meet", (): void => {
    const skin: number[] = [];
    made.surface.forEach((s: string, t: number): void => {
      if (s === "face") skin.push(t);
    });
    for (const z of [0, 8, 16]) {
      // The skin's front at each height: the nearest face crossing of a ray from ahead, ahead of the head's axis. A ray
      // between the rims enters the slit and meets the skin only at the back of the head.
      const contact: number = humanMouthContactAt(made.mouth.mouth, z);
      const rows: [number, number][] = [];
      const through: number[] = [];
      for (let i: number = -150; i <= 150; ++i) {
        const y: number = contact + i * 0.02;
        const hits: number[] = crossings(made, skin, [120, y, z], [-1, 0, 0]).filter((h: number): boolean => 120 - h > 0);
        if (hits.length > 0) rows.push([y, 120 - Math.min(...hits)]);
        else through.push(y);
      }
      // The slit: between the rays that enter it, or at the deepest front if the rims close between two rays.
      const slit: number =
        through.length > 0
          ? (Math.min(...through) + Math.max(...through)) / 2
          : rows.reduce((a: [number, number], r: [number, number]): [number, number] => (r[1] < a[1] ? r : a))[0];
      // Each lip's front from the slit leans ever less forward per height: its slope never rises, to a facet's rounding. A
      // ray between two columns crosses the quads that join them, which fold on their diagonals by up to 0.06 in slope here;
      // the valley the collar removes turned the slope by more than one.
      for (const sense of [1, -1]) {
        const side: [number, number][] = rows.filter(([y]): boolean => sense * (y - slit) > 0 && Math.abs(y - slit) <= 2.4);
        if (sense < 0) side.reverse();
        for (let i: number = 2; i < side.length; ++i) {
          const before: number = (side[i - 1]![1] - side[i - 2]![1]) / Math.abs(side[i - 1]![0] - side[i - 2]![0]);
          const after: number = (side[i]![1] - side[i - 1]![1]) / Math.abs(side[i]![0] - side[i - 1]![0]);
          assert.ok(after <= before + 0.1, `z ${z}: the ${sense > 0 ? "upper" : "lower"} lip's front turns concave at height ${side[i - 1]![0]}: slope ${before} then ${after}`);
        }
      }
    }
    // At the midline the face's valley is the profile's knot at the stomion, 84 mm forward: its spline rounds the lips' V
    // there, and the rims recess behind it to where the lips' lines meet.
    const middle: AutoMovieVector3Tuple[] = rim.map(made.point).filter((p: AutoMovieVector3Tuple): boolean => Math.abs(p[2]) < 1);
    assert.equal(middle.length, 2);
    for (const p of middle) assert.ok(p[0] < 84 - 0.1, `midline rim at ${p}`);
  });

  test("holds every crown within the lining, and every tooth, gum and the tongue behind the skin", (): void => {
    const lining: number[] = [];
    const skin: number[] = [];
    made.surface.forEach((s: string, t: number): void => void (s === "face" ? skin : lining).push(t));
    // Behind the skin: a ray forward leaves through the face once. It turns away from the contact line, as a ray along
    // it can thread the closed slit's hundredths of a millimetre between the lips.
    for (const part of parts) {
      const surface: IAutoMovieSolidSurface = AutoMovieEngineViewLoft.create(part).surface!;
      const first: number = part.stations[0]!;
      const last: number = part.stations.at(-1)!;
      for (let i: number = 1; i < 8; ++i)
        for (let j: number = 0; j < 8; ++j) {
          const p: AutoMovieVector3Tuple = surface.jet(first + ((last - first) * i) / 8, (2 * Math.PI * j) / 8).p;
          const away: number = p[1] < humanMouthContactAt(made.mouth.mouth, p[2]) ? -0.3 : 0.3;
          assert.equal(crossings(made, skin, p, [1, away, 0.03]).length, 1, `${part.name} at ${p} lies behind the skin`);
        }
    }
    // A ray from a crown crosses the band and the sac an odd number of times.
    // The opening test below checks every exposed vertex after root merging.
    for (const tooth of made.mouth.mouth.teeth) {
      const crown = humanToothCrownSections(tooth);
      const r: number = (1 + crown.shoulder) / 2;
      for (const [above, half, labial, lingual] of crown.held)
        for (const [a, b] of [[half, 0], [-half, 0], [0, labial], [0, -lingual], [r * half, r * labial], [-r * half, r * labial]] as const) {
          const p: AutoMovieVector3Tuple = Vector.add(
            Vector.add(tooth.neck, Vector.scale(crown.axis, above)),
            Vector.add(Vector.scale(crown.u, a), Vector.scale(crown.v, b)),
          );
          assert.equal(crossings(made, lining, p, [0.31, 0.83, 0.47]).length % 2, 1, `${tooth.name} at ${p} lies within the lining`);
        }
    }
  });

  const assembly: ReturnType<typeof prepareHumanMouthParts> = prepareHumanMouthParts(
    made.mouth.mouth, parts, PARAMS.partChordMm / 1000,
  );

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Merge each jaw independently. A rejected collar belongs to the gum of the affected jaw.
   * @evidence contracts/development/testing.md#independent-expectations Opposite windings cancel interior edges within each material. Every remaining enamel edge must meet a reversed gum edge at identical positions.
   */
  test.each(["upper", "lower"] as const)("the %s arch joins enamel to gingiva", (jaw: "upper" | "lower"): void => {
    const [enamel, gum]: [IHumanMouthPiece, IHumanMouthPiece] = assembly.arch(jaw);
    assert.deepEqual(gum.diagnostics, [], jaw);
    function boundary(piece: IHumanMouthPiece, reverse: boolean): Set<string> {
      const { positions, indices }: IHumanMouthPiece = piece;
      const count: number = positions.length / 3;
      const open: Set<number> = new Set();
      for (let t: number = 0; t < indices.length; t += 3)
        for (let k: number = 0; k < 3; ++k) {
          const a: number = indices[t + k]!;
          const b: number = indices[t + ((k + 1) % 3)]!;
          if (!open.delete(b * count + a)) open.add(a * count + b);
        }
      const keys: Map<number, string> = new Map();
      function point(v: number): string {
        let key: string | undefined = keys.get(v);
        if (key === undefined) {
          key = positions.slice(3 * v, 3 * v + 3).join("/");
          keys.set(v, key);
        }
        return key;
      }
      const result: Set<string> = new Set();
      const sources: Set<number> = new Set();
      const sinks: Set<number> = new Set();
      for (const edge of open) {
        const start: number = Math.floor(edge / count);
        const end: number = edge % count;
        sources.add(start);
        sinks.add(end);
        const a: string = point(start);
        const b: string = point(end);
        result.add(reverse ? `${b}:${a}` : `${a}:${b}`);
      }
      assert.equal(sources.size, open.size, piece.name);
      assert.equal(sinks.size, open.size, piece.name);
      assert.deepEqual(sources, sinks, piece.name);
      return result;
    }
    const seam: Set<string> = boundary(enamel, false);
    const sockets: Set<string> = boundary(gum, true);
    assert.ok(seam.size > 0, jaw);
    for (const edge of seam) assert.ok(sockets.has(edge), `${jaw} gap at ${edge}`);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Realize the two complete dental arches and tongue before skin binding. A rejected cervical seam is reported on the gum of its arch.
   * @evidence contracts/development/testing.md#independent-expectations The oral anatomy requires enamel and gum on each jaw and one tongue. None may be missing or empty even if all pairwise crossing counts would be zero.
   */
  test("the oral assembly realizes all five surfaces without rejected seams", (): void => {
    const pieces: IHumanMouthPiece[] = assembly.assemble();
    assert.deepEqual(pieces.map((piece: IHumanMouthPiece): string => piece.name), [
      "mouth.teeth.upper", "mouth.teeth.lower", "mouth.gum.upper", "mouth.gum.lower", "mouth.tongue",
    ]);
    for (const piece of pieces) {
      assert.deepEqual(piece.diagnostics, [], piece.name);
      assert.ok(piece.indices.length > 0 && piece.positions.length > 0, piece.name);
    }
  });

  // Each case poses its own instance.
  let prepared: IAutoMovieHumanPreparedSkin | undefined;
  function prepareMouth(): IAutoMovieHumanPreparedSkin {
    if (prepared !== undefined) return prepared;
    // Place the synthetic skeleton's eyes on this head's globe landmarks.
    const frames: Map<string, IAutoMovieHumanSegmentFrame> = createHumanSkinTubeFrames();
    const offset: AutoMovieVector3Tuple = Vector.sub(PLACEMENT.point("globe"), frames.get("eye")!.origin);
    for (const frame of frames.values()) frame.origin = Vector.add(frame.origin, offset);
    prepared = prepareHumanSkin(made.real.mesh, frames, {
      mouth: made.mouth.mouth,
      mouthPieces: assembly.assemble(),
      faceLandmarks: {
        nasion: [85, 80, 0],
        pronasale: [105, 37, 0],
        subnasale: PLACEMENT.point("subnasale"),
        stomion: PLACEMENT.point("stomion"),
        labraleInferius: PLACEMENT.point("labraleInferius"),
        sublabiale: [83, -17, 0],
        pogonion: [86, -25, 0],
        menton: [78, -45, 0],
        globe: PLACEMENT.point("globe"),
        endocanthion: [77, 70, 16],
        exocanthion: [70, 70, 46],
        cheilion: PLACEMENT.point("cheilion"),
        tragion: [0, 60, 65],
      },
      contact: false,
    });
    return prepared;
  }

  /**
   * Intersect the prepared surfaces in their common rest frame. A root inside
   * a solid gum used to cross its surface twice. A shared cervical edge is
   * allowed, but a strict crossing on either side is not.
   *
   * @evidence contracts/development/testing.md#independent-expectations Two solid interiors cannot share volume. The strict triangle query is independent of crown placement, loft sections and root merging.
   * @evidence contracts/development/testing.md#behavioral-verification Check both complete arches, the opposing row, gum and tongue after tessellation and binding.
   */
  test("crowns meet their gum and clear the other oral surfaces", (): void => {
    const surfaces: readonly IAutoMovieHumanPreparedSkinMouthPart[] = prepareMouth().mouthMeshes;
    function read(name: string): IAutoMovieMesh {
      const mesh: IAutoMovieMesh = surfaces.find(
        (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === name,
      )!.mesh;
      assert.ok(mesh.indices && mesh.indices.length > 0, name);
      return mesh;
    }
    const counts: Record<string, number> = {};
    for (const jaw of ["upper", "lower"]) {
      const teeth: IAutoMovieMesh = read(`mouth.teeth.${jaw}`);
      const query: Crossing = Crossing.prepare(teeth);
      counts[jaw] = Crossing.prepareSelf(teeth)(teeth.positions).crossings.length;
      for (const name of [`mouth.gum.${jaw}`, "mouth.tongue"])
        counts[`${jaw} vs ${name}`] = query.measure(read(name), { allPairs: true }).length;
      if (jaw === "upper")
        counts.opposing = query.measure(read("mouth.teeth.lower"), { allPairs: true }).length;
    }
    assert.deepEqual(Object.entries(counts).filter(([, count]: [string, number]): boolean => count > 0), []);
  });

  function openingLimit(skin: IAutoMovieHumanPreparedSkin): number {
    return skin.skeleton.bones.find(
      (bone: IAutoMovieBone): boolean => bone.bone === "jaw",
    )!.constraint!.flexion!.max;
  }

  /**
   * Inspect each realized part through the opening and at every isolated viseme.
   * Before binding the attached gum the synthetic head's upper gum cut
   * 2.622 mm into the lining at rest and 10.557 mm at full opening.
   * The uncorrected kk lifted 4,009 tongue vertices through the lining.
   * PP left the two lips 6.741 mm apart.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The synthetic head's known globe landmark registers its skeleton. The probe reports millimetres inside the tissue and counts hits at the rim where the sign is ambiguous.
   * @evidence contracts/development/testing.md#behavioral-verification The test skins the cut wall and its actual mouth pieces. It exercises the jaw turn and its driven corrective at five positions without rendering or whole-body contact.
   * @evidence contracts/development/testing.md#independent-expectations A point on the inside of the air-facing lining has nonnegative signed distance. Each angle must satisfy the same condition, independently of the fitting or skin weights.
   */
  test.each([0, 0.25, 0.5, 0.75, 1])("the oral lining contains every part at opening fraction %s", (share: number): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const flexion: number = openingLimit(skin) * share;
    const lining: ReturnType<typeof prepareHumanMouthLiningQuery> = prepareHumanMouthLiningQuery(skin);
    const liningFaces: number[] = [];
    made.surface.forEach((name: string, t: number): void => {
      if (name !== "face") liningFaces.push(t);
    });
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    const violations: string[] = [];
    const arch: [number, number][] = humanMouthLingualCurve(made.mouth.mouth.teeth);
    const jaw: IAutoMovieVector3 = probe.resolvedBones().find(
      (bone: IAutoMovieResolvedBone): boolean => bone.bone === "jaw",
    )!.worldPosition;
    try {
      const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.patch({
        joints: [{ bone: "jaw", flexion, abduction: 0, twist: 0 }],
      });
      assert.ok(update.success);
      const read: ReturnType<typeof lining> = lining(probe.positions());
      // Undo the common rotation about -Z. The tongue and the lower
      // incisors should remain on the same side of the lingual curve
      // throughout an opening without tongue articulation.
      const angle: number = flexion * Math.PI / 180;
      const c: number = Math.cos(angle);
      const s: number = Math.sin(angle);
      for (const { name } of skin.mouthMeshes) {
        const posed: Float64Array = probe.partPositions(name);
        let penetration: number = 0;
        let witness: number = -1;
        let surface: readonly number[] = [];
        let triangle: number = -1;
        let boundary: number = 0;
        let pastArch: number = 0;
        for (let i: number = 0; i < posed.length; i += 3) {
          const hit: IAutoMovieSignedMeshQueryHit = read([posed[i]!, posed[i + 1]!, posed[i + 2]!]);
          if (name === "mouth.tongue") {
            const x: number = 1000 * (jaw.x + c * (posed[i]! - jaw.x) - s * (posed[i + 1]! - jaw.y));
            const z: number = 1000 * Math.abs(posed[i + 2]!);
            if (x > arch.at(-1)![0]) ++pastArch;
            else if (x >= arch[0]![0]) {
              const k: number = arch.findIndex(([depth]: [number, number]): boolean => depth >= x);
              const [x0, z0]: [number, number] = arch[Math.max(0, k - 1)]!;
              const [x1, z1]: [number, number] = arch[Math.max(1, k)]!;
              if (z >= z0 + (z1 - z0) * (x - x0) / (x1 - x0)) ++pastArch;
            }
          }
          if (hit.boundary) ++boundary;
          else if (-1000 * hit.signedDistance > penetration) {
            penetration = -1000 * hit.signedDistance;
            witness = i;
            surface = hit.point;
            triangle = liningFaces[hit.triangle]!;
          }
        }
        if (pastArch > 0) violations.push(`${pastArch} tongue vertices past the arch at ${flexion} degrees`);
        if (boundary > 0) violations.push(`${name}: ${boundary} at the open rim`);
        if (penetration > 0) {
          const point: string = Array.from(
            posed.subarray(witness, witness + 3),
            (x: number): string => (1000 * x).toFixed(2),
          ).join(", ");
          const wall: string = surface.map((x: number): string => (1000 * x).toFixed(2)).join(", ");
          const v: number = made.real.mesh.indices[3 * triangle]!;
          const rest: string = made.point(v).map((x: number): string => x.toFixed(2)).join(", ");
          violations.push(`${name} at ${flexion.toFixed(1)} degrees: ${penetration.toFixed(3)} mm at [${point}] against ${made.surface[triangle]} [${wall}], first corner at rest [${rest}]`);
        }
      }
    } finally {
      probe.dispose();
    }
    assert.deepEqual(violations, []);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Follow the actual lower lip through the largest opening and project it in each production camera.
   * @evidence contracts/development/testing.md#independent-expectations The central lower vermilion border must be inside the image square, in normalized device coordinates.
   */
  test("all four speech cameras include the lower lip at maximum opening", async (): Promise<void> => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const flexion: number = openingLimit(skin);
    const violations: string[] = [];
    const border: THREE.Vector3 = new THREE.Vector3().fromArray(
      PLACEMENT.point("labraleInferius"),
    ).multiplyScalar(0.001);
    let nearest: number = 0;
    let distance: number = Infinity;
    for (let i: number = 0; i < skin.bodyMesh.positions.length; i += 3) {
      const d: number = border.distanceToSquared(new THREE.Vector3().fromArray(skin.bodyMesh.positions, i));
      if (d < distance) {
        nearest = i;
        distance = d;
      }
    }
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    try {
      const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.patch({
        joints: [{ bone: "jaw", flexion, abduction: 0, twist: 0 }],
      });
      assert.ok(update.success);
      const template: IAutoMovieRenderPreparedModel = AutoMovieRenderPreparedModel.prepare(skin.model);
      const instance: IAutoMovieRenderModelInstance = template.instantiate(skin.jointAxes, skin.restFrames);
      const root: THREE.Group = new THREE.Group();
      root.rotation.y = -Math.PI / 2;
      root.add(instance.model.object);
      const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(35, 1, 0.05, 20);
      const matrix: IAutoMovieRenderDrawScene = buildHumanCaptureVisemeMatrix({
        person: "face", prepared: skin, mouth: made.mouth.mouth, instance,
        root, camera, scene: new THREE.Scene().add(root), raster: 128,
        dispose: (): void => {
          instance.dispose();
          template.dispose();
        },
      });
      try {
        const views: IAutoMovieCaptureInstant[] = matrix.instants!.filter(
          (frame: IAutoMovieCaptureInstant): boolean => frame.label.startsWith("maximum opening"),
        );
        assert.equal(views.length, 4);
        for (const frame of views) {
          await matrix.seek(frame.seconds);
          const projected: THREE.Vector3 = root.localToWorld(
            new THREE.Vector3().fromArray(probe.positions(), nearest),
          ).project(camera);
          if (Math.max(Math.abs(projected.x), Math.abs(projected.y)) >= 1)
            violations.push(`${frame.label} clips the lip at ${projected.x}, ${projected.y}`);
        }
      } finally {
        matrix.dispose();
      }
    } finally {
      probe.dispose();
    }
    assert.deepEqual(violations, []);
  });

  test("every isolated viseme keeps the tongue inside and meets its contacts", (): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const violations: string[] = [];
    const speech: ReturnType<typeof prepareHumanVisemeInspection> =
      prepareHumanVisemeInspection(skin, made.mouth.mouth);
    try {
      for (const viseme of HUMAN_CAPTURE_VISEMES)
        for (const finding of speech.measure(viseme))
          for (const m of finding.witness.measurements ?? [])
            if (!(Number(m.value) <= Number(m.limit)))
              violations.push(`${viseme} ${m.name}: ${m.value} ${m.unit} exceeds ${m.limit}`);
    } finally {
      speech.dispose();
    }
    assert.deepEqual(violations, []);
  });

  /**
   * A tongue pressed flat against the palate can sit wholly inside the
   * lining and still fold through itself. Check its triangles independently.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Skin the full tongue under each isolated speech pose, including the jaw and the stored contact correction.
   * @evidence contracts/development/testing.md#independent-expectations A material sheet can touch elsewhere on its surface but cannot pass through a non-neighbouring triangle. The strict crossing query ignores shared vertices.
   */
  test("speech keeps the tongue free of self crossings", (): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const tongue: IAutoMovieMesh = skin.mouthMeshes.find(
      (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === "mouth.tongue",
    )!.mesh;
    const measure: ReturnType<typeof Crossing.prepareSelf> = Crossing.prepareSelf(tongue);
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    const violations: string[] = [];
    try {
      for (const viseme of HUMAN_CAPTURE_VISEMES) {
        const expressionWeights: Record<string, number> = {};
        for (const name of HUMAN_CAPTURE_VISEMES)
          if (name !== "sil") expressionWeights[`viseme_${name}`] = Number(name === viseme);
        const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.patch({ expressionWeights });
        assert.ok(update.success);
        const count: number = measure(probe.partPositions("mouth.tongue")).crossings.length;
        if (count) violations.push(`${viseme} crosses ${count} triangle pairs`);
      }
    } finally {
      probe.dispose();
    }
    assert.deepEqual(violations, []);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Compare the terminal point under the driven bones and after reconstruction at full protrusion.
   * @evidence contracts/development/testing.md#independent-expectations No palate or tooth limits the free tip here. Its reconstruction error should stay within the same mucosal clearance as a speech landmark.
   */
  test("reconstruction preserves the free tongue's forward reach", (): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const mesh: IAutoMovieMesh = skin.mouthMeshes.find(
      (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === "mouth.tongue",
    )!.mesh;
    let tip: number = 0;
    for (let i: number = 3; i < mesh.positions.length; i += 3)
      if (mesh.positions[i]! > mesh.positions[tip]!) tip = i;
    const helpers: IAutoMovieHelperPose[] = humanTonguePosePrepare(skin)({ protrusion: 1 });
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    try {
      const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.applyPose({
        skeleton: skin.skeleton.id, root: null, joints: [], helpers,
      });
      assert.ok(update.success);
      const driven: Float64Array = new Float64Array(mesh.positions.length);
      AutoMovieEngineSkinning.prepareSkinMeshInto(
        mesh, skin.restBones, skin.skeleton.helpers, skin.jointAxes,
      )(probe.resolvedBones(), driven, [], helpers);
      const error: number = 1000 * Math.abs(driven[tip]! - probe.partPositions("mouth.tongue")[tip]!);
      assert.ok(error <= HUMAN_MOUTH_PRIOR_MUCOSA, `tip travel changed by ${error} mm`);
    } finally {
      probe.dispose();
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Apply each isolated articulation through the prepared helper chain without speech correctives.
   * @evidence contracts/development/testing.md#independent-expectations The two faces of the same material tongue cannot pass through one another. The geometric query ignores triangles sharing a vertex.
   */
  test("isolated tongue controls preserve the closed surface", (): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const tongue: IAutoMovieMesh = skin.mouthMeshes.find(
      (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === "mouth.tongue",
    )!.mesh;
    const measure: ReturnType<typeof Crossing.prepareSelf> = Crossing.prepareSelf(tongue);
    const articulate: ReturnType<typeof humanTonguePosePrepare> = humanTonguePosePrepare(skin);
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    const violations: string[] = [];
    try {
      for (const entry of HUMAN_CAPTURE_TONGUE_POSES) {
        const update: IAutoMovieHumanSkinInstanceUpdateResult = probe.applyPose({
          skeleton: skin.skeleton.id, root: null, joints: [], helpers: articulate(entry.tongue),
        });
        assert.ok(update.success);
        const count: number = measure(probe.partPositions("mouth.tongue")).crossings.length;
        if (count) violations.push(`${entry.name} crosses ${count} triangle pairs`);
      }
    } finally {
      probe.dispose();
    }
    assert.deepEqual(violations, []);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Check the skin, the lip junctions and the lining as one surface during jaw and speech motion.
   * @evidence contracts/development/testing.md#behavioral-verification Pose every viseme and the full opening on a cut, bound synthetic face.
   * @evidence contracts/development/testing.md#independent-expectations Translating a lip may close the fissure but cannot put one material triangle through another. A shared corner or seam is excluded by the independent strict query.
   */
  test("the moving lip and lining stay on their own sides of the fissure", (): void => {
    const skin: IAutoMovieHumanPreparedSkin = prepareMouth();
    const measure: ReturnType<typeof Crossing.prepareSelf> = Crossing.prepareSelf(skin.bodyMesh);
    const probe: IAutoMovieHumanSkinInstance = skin.instantiate();
    const violations: string[] = [];
    const rest: ReturnType<IAutoMovieHumanSkinInstance["snapshot"]> = probe.snapshot();
    function check(name: string): void {
      const posed: Float64Array = probe.positions();
      const pairs: IAutoMovieMeshCrossing[] = measure(posed).crossings;
      if (pairs.length === 0) return;
      function describeTriangle(t: number): string {
        const corners: number[] = skin.bodyMesh.indices!.slice(3 * t, 3 * t + 3);
        return corners.map((v: number): string => {
          const position: string = Array.from(posed.subarray(3 * v, 3 * v + 3),
            (x: number): string => (1000 * x).toFixed(5)).join(",");
          return `${v} ${made.owner(v)} ${made.point(v).map((x: number): string => x.toFixed(5))} -> ${position}`;
        }).join(" / ");
      }
      const first: IAutoMovieMeshCrossing = pairs[0]!;
      violations.push(`${name} crossing count ${pairs.length}, first in mm: ${describeTriangle(first.triangle)} against ${describeTriangle(first.other)}`);
    }
    try {
      for (const viseme of HUMAN_CAPTURE_VISEMES) {
        const weights: Record<string, number> = {};
        for (const name of HUMAN_CAPTURE_VISEMES)
          if (name !== "sil") weights[`viseme_${name}`] = Number(name === viseme);
        assert.ok(probe.patch({ expressionWeights: weights }).success);
        check(viseme);
      }
      assert.ok(probe.restore(rest).success);
      assert.ok(probe.applyPose({
        skeleton: skin.skeleton.id, root: null,
        joints: [{ bone: "jaw", flexion: openingLimit(skin), abduction: 0, twist: 0 }],
      }).success);
      check("maximum opening");
    } finally {
      probe.dispose();
    }
    assert.deepEqual(violations, []);
  });

  test("names each tooth's side by +Z, the right", (): void => {
    for (const tooth of made.mouth.mouth.teeth)
      assert.ok(tooth.name.includes(".right.") ? tooth.neck[2] > 0 : tooth.neck[2] < 0, `${tooth.name} at ${tooth.neck}`);
  });
});
