import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltFloatingBody,
  IAutoMovieBuiltSupportSweepReport,
  IAutoMovieGeometry,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMoviePropSpec,
  IAutoMovieQuaternion,
  IAutoMovieSetPieceSupport,
  IAutoMovieStageSetPiece,
  IAutoMovieVector3,
} from "@automovie/interface";
import { outwardBoxMesh } from "../test/engine/outwardBoxMesh";
import { compose } from "../matrix/matrix4/compose";
import { transformPoint } from "../matrix/matrix4/transformPoint";
import { identity } from "../rotation/quaternion/identity";
import { multiply } from "../rotation/quaternion/multiply";
import { prepareAxisAngle } from "../rotation/quaternion/prepareAxisAngle";
import { rotateVector } from "../rotation/quaternion/rotateVector";
import { AutoMovieEngineSupportTolerance } from "../../architecture/AutoMovieEngineSupportTolerance";
import { builtOpeningTestPartition } from "../test/engine/builtOpeningTestPartition";
import { environmentSupportReport } from "./environmentSupportReport";

function readEnvironmentSupport(
  input: Parameters<typeof environmentSupportReport>[0],
): IAutoMovieSetPieceSupport[] {
  const result = environmentSupportReport(input);
  assert.ok(result.success);
  return result.value;
}
import { environmentSupportSweep } from "./environmentSupportSweep";

/*
 * Ported from the archetypes scenario `test_environment_support_report_faces`:
 * a piece is judged against the upward and downward faces its host's parts
 * offer, not against the host's whole box. Every host is built from axis boxes
 * whose faces are known by construction, then turned three ways.
 */

interface IBox {
  min: IAutoMovieVector3;
  max: IAutoMovieVector3;
}

const SEAT: number = 0.45;
const SHELF: number = 0.82;
const TOP: number = 0.75;

const CHAIR: IBox[] = [
  { min: { x: -0.25, y: 0.4, z: -0.25 }, max: { x: 0.25, y: SEAT, z: 0.25 } },
  { min: { x: -0.25, y: SEAT, z: 0.2 }, max: { x: 0.25, y: 0.95, z: 0.25 } },
];
const BOOKCASE: IBox[] = [
  { min: { x: -0.4, y: 0, z: 0.15 }, max: { x: 0.4, y: 1.8, z: 0.2 } },
  { min: { x: -0.4, y: 0.4, z: -0.2 }, max: { x: 0.4, y: 0.42, z: 0.15 } },
  { min: { x: -0.4, y: SHELF - 0.02, z: -0.2 }, max: { x: 0.4, y: SHELF, z: 0.15 } },
  { min: { x: -0.4, y: 1.4, z: -0.2 }, max: { x: 0.4, y: 1.42, z: 0.15 } },
];
const TABLE: IBox[] = [
  { min: { x: -0.5, y: TOP - 0.03, z: -0.4 }, max: { x: 0.5, y: TOP, z: 0.4 } },
  { min: { x: -0.5, y: 0, z: -0.4 }, max: { x: -0.45, y: TOP - 0.03, z: -0.35 } },
  { min: { x: 0.45, y: 0, z: 0.35 }, max: { x: 0.5, y: TOP - 0.03, z: 0.4 } },
];
const CEILING: IBox[] = [
  { min: { x: -1, y: -0.1, z: -1 }, max: { x: 1, y: 0.1, z: 1 } },
];
const FLOOR: IBox[] = [
  { min: { x: -10, y: -0.1, z: -10 }, max: { x: 10, y: 0, z: 10 } },
];
const CUP: IBox = { min: { x: -0.03, y: 0, z: -0.03 }, max: { x: 0.03, y: 0.1, z: 0.03 } };
const BOOK: IBox = { min: { x: -0.1, y: 0, z: -0.07 }, max: { x: 0.1, y: 0.25, z: 0.07 } };
const CRATE: IBox = { min: { x: -0.15, y: 0, z: -0.12 }, max: { x: 0.15, y: 0.2, z: 0.12 } };
const LAMP: IBox = { min: { x: -0.1, y: -0.4, z: -0.1 }, max: { x: 0.1, y: 0, z: 0.1 } };

const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const TURNS: [string, IAutoMovieQuaternion][] = [
  ["unturned", identity()],
  ["turned", prepareAxisAngle(UP)(90)],
  ["turned and tilted", multiply(prepareAxisAngle(UP)(90), prepareAxisAngle({ x: 1, y: 0, z: 0 })(10))],
];

function model(id: string, boxes: readonly IBox[], reads: Map<string, number>): IAutoMovieModel {
  reads.set(id, 0);
  return {
    id,
    name: id,
    origin: "generated",
    parts: boxes.map((box: IBox, index: number): IAutoMovieModelPart => {
      const geometry: IAutoMovieGeometry = { type: "mesh", mesh: outwardBoxMesh(box.min, box.max) };
      return {
        id: `${id}-${index}`,
        name: null,
        get geometry(): IAutoMovieGeometry {
          reads.set(id, reads.get(id)! + 1);
          return geometry;
        },
        material: null,
        attachedBone: null,
        transform: null,
      };
    }),
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
  };
}

interface IScenario {
  report: IAutoMovieSetPieceSupport[];
  reversed: IAutoMovieSetPieceSupport[];
  reads: Map<string, number>;
  models: IAutoMovieModel[];
}

function scenario(name: string, turn: IAutoMovieQuaternion): IScenario {
  const reads: Map<string, number> = new Map();
  const models: IAutoMovieModel[] = [
    model("chair", CHAIR, reads),
    model("bookcase", BOOKCASE, reads),
    model("table", TABLE, reads),
    model("cup", [CUP], reads),
    model("book", [BOOK], reads),
    model("crate", [CRATE], reads),
    model("lamp", [LAMP], reads),
    model("ceiling", CEILING, reads),
    model("floor", FLOOR, reads),
  ];
  const yaw: IAutoMovieQuaternion = prepareAxisAngle(UP)(name === "unturned" ? 0 : 90);
  const set: IAutoMovieStageSetPiece[] = [{ node: "floor", model: "floor", position: { x: 0, y: 0, z: 0 } }];
  const normal: IAutoMovieVector3 = rotateVector(turn, UP);
  function host(node: string, id: string, position: IAutoMovieVector3): number[] {
    set.push({ node, model: id, position, rotation: turn });
    return compose(position, turn, { x: 1, y: 1, z: 1 });
  }
  // Seat a guest's footprint on the host's tilted face plane: its bottom (or
  // top) at the plane's highest (or lowest) height over the footprint corners
  // and centre, plus the offset.
  function guest(node: string, id: string, box: IBox, frame: number[], local: IAutoMovieVector3, side: "top" | "underside", offset: number): void {
    const point: IAutoMovieVector3 = transformPoint(frame, local);
    const placed: number[] = compose({ x: point.x, y: 0, z: point.z }, yaw, { x: 1, y: 1, z: 1 });
    const corners: IAutoMovieVector3[] = [
      [box.min.x, box.min.z],
      [box.max.x, box.min.z],
      [box.max.x, box.max.z],
      [box.min.x, box.max.z],
    ].map(([x, z]: number[]): IAutoMovieVector3 => transformPoint(placed, { x: x!, y: 0, z: z! }));
    const xs: number[] = corners.map((c: IAutoMovieVector3): number => c.x);
    const zs: number[] = corners.map((c: IAutoMovieVector3): number => c.z);
    const height = (x: number, z: number): number =>
      point.y - (normal.x * (x - point.x) + normal.z * (z - point.z)) / normal.y;
    const probes: number[] = [
      [Math.min(...xs), Math.min(...zs)],
      [Math.max(...xs), Math.min(...zs)],
      [Math.max(...xs), Math.max(...zs)],
      [Math.min(...xs), Math.max(...zs)],
      [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2],
    ].map(([x, z]: number[]): number => height(x!, z!));
    set.push({
      node,
      model: id,
      position: {
        x: point.x,
        y: side === "top" ? Math.max(...probes) - box.min.y + offset : Math.min(...probes) - box.max.y - offset,
        z: point.z,
      },
      rotation: yaw,
    });
  }
  guest("cupOnSeat", "cup", CUP, host("chairA", "chair", { x: -3, y: 0, z: 0 }), { x: 0, y: SEAT, z: 0 }, "top", 0);
  guest("cupOverSeat", "cup", CUP, host("chairB", "chair", { x: -3, y: 0, z: 3 }), { x: 0, y: SEAT, z: 0 }, "top", 0.005);
  guest("book", "book", BOOK, host("bookcase", "bookcase", { x: 0, y: 0, z: 0 }), { x: 0, y: SHELF, z: -0.03 }, "top", 0);
  guest("crateOnTop", "crate", CRATE, host("tableA", "table", { x: 3, y: 0, z: 0 }), { x: 0, y: TOP, z: 0 }, "top", 0);
  guest("crateInTop", "crate", CRATE, host("tableB", "table", { x: 3, y: 0, z: 3 }), { x: 0, y: TOP, z: 0 }, "top", -0.01);
  guest("lamp", "lamp", LAMP, host("ceiling", "ceiling", { x: 0, y: 2.7, z: 4 }), { x: 0, y: -0.1, z: 0 }, "underside", 0);
  for (const id of reads.keys()) reads.set(id, 0);
  const report: IAutoMovieSetPieceSupport[] = readEnvironmentSupport({ set, models, props: [] });
  const counted: Map<string, number> = new Map(reads);
  const reversed: IAutoMovieSetPieceSupport[] = readEnvironmentSupport({ set: [...set].reverse(), models, props: [] });
  return { report, reversed, reads: counted, models };
}

function sits(report: readonly IAutoMovieSetPieceSupport[], node: string, status: IAutoMovieSetPieceSupport["status"], support: string, gap: number): void {
  const entry: IAutoMovieSetPieceSupport | undefined = report.find((e: IAutoMovieSetPieceSupport): boolean => e.node === node);
  assert.ok(entry !== undefined, node);
  assert.equal(entry.status, status, node);
  assert.equal(entry.support, support, node);
  assert.ok(entry.gap !== null && Math.abs(entry.gap - gap) <= 1e-9, `${node} gap ${entry.gap}`);
}

for (const [name, turn] of TURNS) {
  test(`${name}: guests rest on the host part's face, not on the host's box`, () => {
    const { report } = scenario(name, turn);
    // The chair's and bookcase's boxes top out at their backs (0.95 m, 1.8 m);
    // the guests rest on the seat and the middle shelf.
    sits(report, "cupOnSeat", "resting", "chairA", 0);
    sits(report, "book", "resting", "bookcase", 0);
    sits(report, "crateOnTop", "resting", "tableA", 0);
  });

  test(`${name}: a 5 mm lift floats and a 10 mm push sinks against the host, not the floor`, () => {
    const { report } = scenario(name, turn);
    sits(report, "cupOverSeat", "floating", "chairB", 0.005);
    sits(report, "crateInTop", "sunk", "tableB", -0.01);
  });

  test(`${name}: a lamp meeting a slab's underside hangs from it`, () => {
    sits(scenario(name, turn).report, "lamp", "hanging", "ceiling", 0);
  });

  test(`${name}: the reversed set reports the same findings reversed`, () => {
    const { report, reversed } = scenario(name, turn);
    assert.deepEqual([...reversed].reverse(), report);
  });

  test(`${name}: each model's geometry is read once per report`, () => {
    // Chair, table and cup are each staged twice.
    const { reads, models } = scenario(name, turn);
    for (const m of models) assert.equal(reads.get(m.id), m.parts.length, m.id);
  });
}

test("refuses a negative tolerance", () => {
  const result = environmentSupportReport({ set: [], models: [], props: [], tolerance: -1e-3 });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map(({ kind, path, value }) => [kind, path, value]),
    [["range", "$input.tolerance", -1e-3]],
  );
});

describe("environmentSupportReport placements and buildings", () => {
  const SUNK_CRATE: IBox = { min: { x: -0.15, y: -0.05, z: -0.12 }, max: { x: 0.15, y: 0.4, z: 0.12 } };
  const at = (node: string, id: string, y: number): IAutoMovieStageSetPiece => ({ node, model: id, position: { x: 0, y, z: 0 } });

  test("a crate with no placement floats or sinks by its authored height plus its rest-box underside", () => {
    const reads: Map<string, number> = new Map();
    const models: IAutoMovieModel[] = [model("floor", FLOOR, reads), model("crate", [SUNK_CRATE], reads)];
    for (const [y, status] of [[0.8, "floating"], [-0.3, "sunk"]] as const) {
      const [, crate] = readEnvironmentSupport({ set: [at("floor", "floor", 0), at("crate", "crate", y)], models, props: [] });
      assert.equal(crate!.status, status);
      assert.ok(Math.abs(crate!.gap! - (y + SUNK_CRATE.min.y)) <= 1e-9, `gap ${crate!.gap}`);
    }
  });

  test("a cup on a table rests on it, and a declared placement is not measured again", () => {
    const reads: Map<string, number> = new Map();
    const models: IAutoMovieModel[] = [model("floor", FLOOR, reads), model("table", TABLE, reads), model("cup", [CUP], reads)];
    const set: IAutoMovieStageSetPiece[] = [at("floor", "floor", 0), at("table", "table", 0), at("cup", "cup", TOP)];
    sits(readEnvironmentSupport({ set, models, props: [] }), "cup", "resting", "table", 0);
    const declared: IAutoMoviePropSpec = {
      node: "cup",
      model: models[2]!,
      articulation: null,
      placement: {
        relations: [{ kind: "on-support", target: { kind: "prop-affordance", prop: "table", affordance: "stack" } }],
        footprint: null,
        clearance: [],
      },
    };
    assert.deepEqual(readEnvironmentSupport({ set, models, props: [declared] })[2], {
      node: "cup",
      status: "declared",
      gap: null,
      support: null,
    });
  });

  test("a composed building's bodies each appear once with that building's own sweep verdict", () => {
    const environment: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    const bodies: string[] = environment.elements
      .filter((element: IAutoMovieBuiltElement): boolean => element.model !== null)
      .map((element: IAutoMovieBuiltElement): string => `${environment.id}/${element.id}`);
    assert.ok(bodies.length > 0);
    const result = environmentSupportSweep({ environment, groundY: 0, tolerance: AutoMovieEngineSupportTolerance });
    assert.ok(result.success);
    const sweep: IAutoMovieBuiltSupportSweepReport = result.value;
    const floating: Set<string> = new Set(
      sweep.floating
        .filter((body: IAutoMovieBuiltFloatingBody): boolean => body.body.kind === "element")
        .map((body: IAutoMovieBuiltFloatingBody): string => `${environment.id}/${body.body.id}`),
    );
    const report: IAutoMovieSetPieceSupport[] = readEnvironmentSupport({
      set: bodies.map((node: string): IAutoMovieStageSetPiece => ({ node, model: "panel", position: { x: 0, y: 0, z: 0 } })),
      models: environment.models,
      props: [],
      buildings: [{ environment, groundY: 0 }],
    });
    assert.deepEqual(report.map((entry: IAutoMovieSetPieceSupport): string => entry.node), bodies);
    for (const entry of report) assert.equal(entry.status === "floating", floating.has(entry.node), entry.node);
  });
});
