import assert from "node:assert/strict";
import { AutoMovieEngineBuiltRoute } from "@automovie/engine";
import { describe, test } from "vitest";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltRoute,
  IAutoMovieConstraintError,
  IAutoMovieInspectionDiagnostics as Diagnostics,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieMotionError,
} from "@automovie/interface";
import * as THREE from "three";

import { AutoMovieRenderInspectionOverlay } from "../../scene/AutoMovieRenderInspectionOverlay";
import { createInspectionDiagnosticOverlay } from "./createInspectionDiagnosticOverlay";

describe("createInspectionDiagnosticOverlay", (): void => {
  /** Float32 vertex storage of a centre plus half a 5 cm side, metres. */
  const VERTEX_TOLERANCE: number = 1e-6;

  interface IWitness {
    x: number;
    confidence?: Diagnostics.IFinding["confidence"];
    category?: Diagnostics.IFinding["category"];
    filmTime?: number;
    located?: false;
  }

  /** A sample at 1 s with one collision finding per witness. */
  function packet(witnesses: IWitness[]): Diagnostics {
    return {
      scope: "s",
      time: { filmTime: 1 },
      coverage: [],
      findings: witnesses.map((witness: IWitness, index: number): Diagnostics.IFinding => ({
        check: "collision",
        key: `k${index}`,
        code: "scene-penetration",
        paths: [`a${index}`],
        category: witness.category ?? "error",
        confidence: witness.confidence ?? "confirmed",
        message: "Overlap.",
        witness: {
          ...(witness.located === false ? {} : { point: { x: witness.x, y: 0, z: 0 } }),
          ...(witness.filmTime === undefined ? {} : { time: { filmTime: witness.filmTime } }),
        },
      })),
    };
  }

  /** Draws through one overlay and records the object attached during each render. */
  function harness() {
    const scene: THREE.Scene = new THREE.Scene();
    const overlay = createInspectionDiagnosticOverlay();
    const seen: (THREE.Object3D | undefined)[] = [];
    const draw = (witnesses: IWitness[], stroke: number = 2): IAutoMovieInspectionLegendEntry[] =>
      overlay.render({
        scene,
        diagnostics: packet(witnesses),
        width: 640,
        height: 360,
        stroke,
        render: (): void => {
          seen.push(scene.children.at(-1));
        },
      });
    return { scene, overlay, seen, draw };
  }

  function left(object: THREE.Object3D | undefined): number {
    assert.ok(object !== undefined);
    return new THREE.Box3().setFromObject(object).min.x;
  }

  test("moves the kept cubes in place while the colour sequence and stroke repeat", (): void => {
    const { scene, seen, draw } = harness();
    draw([{ x: 1 }]);
    assert.ok(Math.abs(left(seen[0]) - 0.975) <= VERTEX_TOLERANCE);
    draw([{ x: 2 }]);
    assert.equal(seen[1], seen[0]);
    assert.ok(Math.abs(left(seen[1]) - 1.975) <= VERTEX_TOLERANCE);
    // Attached only for the caller's render.
    assert.equal(scene.children.length, 0);
  });

  test("rebuilds for another colour sequence or stroke and releases the old cubes", (): void => {
    const { seen, draw } = harness();
    draw([{ x: 2 }]);
    const disposed: string[] = [];
    const [first] = seen;
    assert.ok(first !== undefined);
    first.traverse((object: THREE.Object3D): void => {
      if (object instanceof THREE.Mesh)
        object.geometry.addEventListener("dispose", (): void => {
          disposed.push("first");
        });
    });
    const legend: IAutoMovieInspectionLegendEntry[] = draw([{ x: 2 }, { x: 3, confidence: "candidate" }]);
    assert.notEqual(seen[1], seen[0]);
    assert.ok(disposed.length > 0);
    assert.deepEqual(legend, [
      { label: "production error", color: 0xff0000, count: 1 },
      { label: "possible production error", color: 0xe6a300, count: 1 },
    ]);
    draw([{ x: 2 }, { x: 3, confidence: "candidate" }], 3);
    assert.notEqual(seen[2], seen[1]);
  });

  test("draws located errors and warnings of the sample's own time", (): void => {
    const { seen, draw } = harness();
    const legend: IAutoMovieInspectionLegendEntry[] = draw([
      { x: 1, category: "warning" },
      { x: 2, located: false },
      { x: 3, filmTime: 2 },
      { x: 4, filmTime: 1 },
    ]);
    assert.deepEqual(legend, [
      { label: "production error", color: 0xff0000, count: 1 },
      { label: "production warning", color: 0xe6a300, count: 1 },
    ]);
    const group: THREE.Object3D | undefined = seen[0];
    assert.ok(group !== undefined);
    const bounds: THREE.Box3 = new THREE.Box3().setFromObject(group);
    assert.ok(Math.abs(bounds.min.x - 0.975) <= VERTEX_TOLERANCE);
    assert.ok(Math.abs(bounds.max.x - 4.025) <= VERTEX_TOLERANCE);
  });

  test("renders without attaching anything when no witness is located or findings are empty", (): void => {
    const { scene, seen, draw, overlay } = harness();
    assert.deepEqual(draw([{ x: 1, located: false }]), []);
    assert.deepEqual(seen, [undefined]);
    assert.equal(scene.children.length, 0);
    let rendered: number = 0;
    assert.deepEqual(
      overlay.render({
        scene,
        diagnostics: { scope: "s", time: { filmTime: 1 }, coverage: [], findings: [] },
        width: 640,
        height: 360,
        stroke: 2,
        render: (): void => {
          ++rendered;
        },
      }),
      [],
    );
    assert.equal(rendered, 1);
    assert.equal(scene.children.length, 0);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Covers route and motion failures and warnings at matching and other film times.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public diagnostic overlay with a route result and an inline motion fallback to exercise the declared types and the placed witness mesh.
   * @evidence contracts/development/testing.md#independent-expectations The red and amber legend counts follow the typed severities, and each five-centimetre cube extends 0.025 m from its authored centre.
   */
  test("draws route failures, fallback motion refusals and timed constraint warnings", (): void => {
    const environment: IAutoMovieBuiltEnvironment = {
      version: 1, id: "hall", units: "meter",
      buildings: [{ id: "hall", element: "building", space: "hall" }],
      models: [], modelReferences: [],
      elements: [{
        id: "building", kind: "building", parent: null, model: null, space: "hall",
        transform: {
          translation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      }],
      spaces: [{ id: "hall", kind: "room", parent: null, cells: [] }],
      boundaries: [], openings: [], connectors: [], surfaces: [], walkable: [],
    };
    const route: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(environment, {
      from: { space: "hall", point: { x: 2, y: 0, z: 0 } },
      to: { space: "hall", point: { x: 4, y: 0, z: 0 } },
      at: 1, radius: 0.25, height: 1.7, tolerance: 0,
    });
    assert.equal(route.success, false);
    const overlay = AutoMovieRenderInspectionOverlay.createDiagnosticOverlay();
    const scene: THREE.Scene = new THREE.Scene();
    const bounds: THREE.Box3 = new THREE.Box3();
    try {
      assert.deepEqual(overlay.render({
        scene, validation: route, width: 640, height: 360, stroke: 2,
        render: (): void => { bounds.setFromObject(scene); },
      }), [{ label: "production error", color: 0xff0000, count: 2 }]);
      assert.ok(Math.abs(bounds.min.x - 1.975) <= VERTEX_TOLERANCE);
      assert.ok(Math.abs(bounds.max.x - 4.025) <= VERTEX_TOLERANCE);
      assert.equal(scene.children.length, 0);
      const warning: IAutoMovieConstraintError = {
        domain: "constraint", kind: "physics", severity: "warning",
        path: "actor.support", value: 0.05, expected: "Full planted support",
        reason: "The heel lifts", fix: "Lower the support target",
        location: { subject: "actor", filmTime: 1, point: { x: 2, y: 0, z: 0 } },
      };
      assert.deepEqual(overlay.render({
        scene, validation: { success: true, value: null, warnings: [warning] }, filmTime: 1,
        width: 640, height: 360, stroke: 2,
        render: (): void => { bounds.setFromObject(scene); },
      }), [{ label: "production warning", color: 0xe6a300, count: 1 }]);
      assert.ok(Math.abs(bounds.min.x - 1.975) <= VERTEX_TOLERANCE);
      const unlocated: IAutoMovieArchetypeError = {
        domain: "archetype", kind: "parameter", severity: "error",
        path: "measure.width", archetype: "desk", axis: "width", value: -1,
        expected: "A positive width", reason: "The width is negative",
        fix: "Choose a width in range", feasible: null,
      };
      const refusal: IAutoMovieMotionError = {
        domain: "motion", kind: "reach", severity: "error",
        path: "actor.hand", performer: "actor", act: "grip", instance: 1,
        axis: "hand", value: 1, expected: "A reachable grip point",
        reason: "The hand falls short", fix: "Bring the grip within reach",
        feasible: null,
        location: { subject: "actor", filmTime: 1, point: { x: 3, y: 0, z: 0 } },
      };
      assert.deepEqual(overlay.render({
        scene, diagnostics: packet([{ x: 1, confidence: "candidate" }]),
        validation: { success: false, value: { support: "planted" }, errors: [refusal, unlocated], warnings: [
          warning,
          { ...warning, location: { filmTime: 2, point: { x: 6, y: 0, z: 0 } } },
        ] },
        width: 640, height: 360, stroke: 2,
        render: (): void => { bounds.setFromObject(scene); },
      }), [
        { label: "production error", color: 0xff0000, count: 1 },
        { label: "possible production error", color: 0xe6a300, count: 1 },
        { label: "production warning", color: 0xe6a300, count: 1 },
      ]);
      assert.ok(Math.abs(bounds.min.x - 0.975) <= VERTEX_TOLERANCE);
      assert.ok(Math.abs(bounds.max.x - 3.025) <= VERTEX_TOLERANCE);
      assert.deepEqual(overlay.render({
        scene, validation: { success: false, value: null, errors: [refusal, unlocated], warnings: [warning] },
        filmTime: 1.5, holdMotionWitnesses: true, width: 640, height: 360, stroke: 2,
        render: (): void => { bounds.setFromObject(scene); },
      }), [{ label: "production error", color: 0xff0000, count: 1 }]);
      assert.ok(Math.abs(bounds.min.x - 2.975) <= VERTEX_TOLERANCE);
      assert.ok(Math.abs(bounds.max.x - 3.025) <= VERTEX_TOLERANCE);
    } finally {
      overlay.dispose();
    }
  });

  test("detaches the overlay when the render throws and disposes idempotently", (): void => {
    const { scene, overlay } = harness();
    assert.throws(
      (): unknown =>
        overlay.render({
          scene,
          diagnostics: packet([{ x: 1 }]),
          width: 640,
          height: 360,
          stroke: 2,
          render: (): never => {
            throw new Error("draw failed");
          },
        }),
      /draw failed/u,
    );
    assert.equal(scene.children.length, 0);
    overlay.dispose();
    overlay.dispose();
  });
});
