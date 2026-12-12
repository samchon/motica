import assert from "node:assert/strict";
import { AutoMovieEnginePhysicalGeometry } from "@automovie/engine";
import type { IAutoMovieRigidTransform, IAutoMovieSceneCollision } from "@automovie/interface";
import { describe, test } from "vitest";
import * as THREE from "three";

import { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import { AutoMovieRenderInspectionPath } from "../../scene/AutoMovieRenderInspectionPath";
import { readCollisionJointedBody } from "../collision-inspection/readCollisionJointedBody";
import { bindCollisionJointedBody } from "../collision-inspection/bindCollisionJointedBody";
import { readCollisionTopology } from "../collision-inspection/readCollisionTopology";
import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { SETTLED_COLLISION_LIMITS } from "../production-admission/SETTLED_COLLISION_LIMITS";
import { createHumanPolygonFixture } from "../test/human/createHumanPolygonFixture";
import { createRenderPolygonFigure } from "./createRenderPolygonFigure";

const fixture: ReturnType<typeof createHumanPolygonFixture> = createHumanPolygonFixture();

function face(figure: AutoMovieRenderHumanPolygon.IFigure): THREE.Object3D | undefined {
  return figure.drawing.head.object.getObjectByName("human.cartoon.face");
}

describe("createRenderPolygonFigure", (): void => {
  test("binds a grip only to the displayed part on its actual joint", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({ evaluate: () => fixture });
    const scene: THREE.Group = new THREE.Group();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const held: THREE.Mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    const socket: THREE.Group = new THREE.Group();
    const hand: THREE.Object3D | undefined = figure.drawing.bones.get("leftHand");
    const palm: THREE.Mesh | undefined = figure.drawing.parts.get("leftHand");
    const torso: THREE.Mesh | undefined = figure.drawing.parts.get("spine");
    assert.ok(hand !== undefined && palm !== undefined && torso !== undefined);
    scene.add(figure.object, held);
    hand.add(socket);
    function read(
      anchor: THREE.Object3D,
      nominated?: THREE.Object3D,
    ): ReturnType<typeof AutoMovieRenderInspection.selectPlacedChecks>[number]["contactAllowance"] {
      return AutoMovieRenderInspection.selectPlacedChecks({
        scene, time: { filmTime: 0.5 }, fps: 30,
        grips: [{
          key: "held", required: true, path: "held", maxDistance: 0.05, maxAngle: 0.1,
          windows: [{
            from: 0, to: 1, hand: anchor, prop: held,
            expected: {
              type: "static",
              transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
            },
            ...(nominated === undefined ? {} : { contactParts: { first: nominated, second: held } }),
          }],
        }],
      })[0]?.contactAllowance;
    }
    try {
      assert.equal(read(hand)?.first, palm);
      assert.equal(read(socket, palm)?.first, palm);
      assert.equal(read(socket, torso), undefined);
    } finally {
      held.geometry.dispose();
      material.dispose();
      figure.dispose();
    }
  });

  /**
   * Verify the placed driven face through its collision geometry.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Samples the public driver around a blink and jaw transition, then reads the placed figure through the production collision observer.
   * @evidence contracts/development/testing.md#independent-expectations Checks that every drawn mark enters collection with a surface before accepting zero open-surface rows and no penetration against its fitted head.
   */
  test("collects the driven face as closed solids across a blink and expression transition", async (): Promise<void> => {
    const geometry: Awaited<ReturnType<typeof AutoMovieEnginePhysicalGeometry.prepare>> =
      await AutoMovieEnginePhysicalGeometry.prepare();
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({
      evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture,
    });
    const scene: THREE.Scene = new THREE.Scene();
    scene.add(figure.object);
    try {
      const attachment: THREE.Object3D = figure.drawing.head.object;
      const headMesh: THREE.Mesh | undefined = figure.drawing.parts.get("head");
      assert.ok(headMesh !== undefined);
      const headPath: string = AutoMovieRenderInspectionPath.entityPathOf({ root: scene, object: headMesh });
      const head: IAutoMovieRigidTransform = {
        position: attachment.getWorldPosition(new THREE.Vector3()),
        rotation: attachment.getWorldQuaternion(new THREE.Quaternion()),
      };
      const prepared: ReturnType<typeof AutoMovieRenderHumanCartoon.prepareDriver> = AutoMovieRenderHumanCartoon.prepareDriver({
        seed: "performer", blink: "conversing",
        cues: [{ at: 0.25, ease: 0.5, jaw: { opening: 16 }, units: [{ unit: "lipCornerPuller", side: "both", intensity: 0.65 }] }],
      });
      assert(prepared.success);
      const driver: AutoMovieRenderHumanCartoon.FaceDriver = prepared.value;
      function closure(second: number): number {
        return driver(second, head).expression.units.find(({ unit }) => unit === "eyesClosed")?.intensity ?? 0;
      }
      let peak: number = 0;
      let peakAmount: number = 0;
      for (let i: number = 1; i <= 2_308; ++i) {
        const second: number = i / 1_000;
        const amount: number = closure(second);
        if (amount > peakAmount) {
          peak = second;
          peakAmount = amount;
        }
      }
      assert.ok(peakAmount > 0.99);
      const closing: number = closure(peak - 0.04);
      const opening: number = closure(peak + 0.08);
      assert.ok(closing > 0.45 && closing < 0.55);
      assert.ok(opening > 0.45 && opening < 0.55);
      for (const time of [peak - 0.04, peak, peak + 0.08, 0.5, 0.75]) {
        const sample: AutoMovieRenderHumanCartoon.IFaceSample = driver(time, head);
        figure.place({ posed: fixture.posed }, sample.head, sample.expression);
        assert.deepEqual(figure.unsupported, []);
        const current: THREE.Object3D | undefined = face(figure);
        assert.ok(current !== undefined && current.children.length > 0);
        scene.updateMatrixWorld(true);
        const layer: AutoMovieRenderInspection.IPlacedSceneCollisionLayer = {
          id: "face",
          root: scene,
          localSeconds: time,
          required: true,
          sweeps: [],
        };
        const collected: AutoMovieRenderInspectionGeometry.IResult =
          AutoMovieRenderInspectionGeometry.collectCollisionParts(layer, { posedVertices: 10_000 });
        assert.ok(collected.surfaces.has(headPath));
        const markPaths: Set<string> = new Set();
        for (const mark of current.children) {
          assert.ok(mark instanceof THREE.Mesh);
          assert.equal(readCollisionTopology(mark.geometry)?.closed, true, `${mark.name} at ${time}`);
          const path: string = AutoMovieRenderInspectionPath.entityPathOf({ root: scene, object: mark });
          markPaths.add(path);
          const part: IAutoMovieSceneCollision.IPart | undefined =
            collected.parts.find(({ id }) => id === path);
          assert.ok(part?.geometry && collected.surfaces.has(part.id), `${mark.name} omitted at ${time}`);
        }
        const report: AutoMovieRenderInspection.IPlacedSceneCollisionResult =
          AutoMovieRenderInspection.observePlacedSceneCollisions({
            time: { filmTime: time },
            layers: [layer],
            geometry,
            limits: SETTLED_COLLISION_LIMITS,
          });
        assert.ok(!report.coverage.some((row) =>
          !row.success && row.reason === "open-surface" &&
          row.paths?.some((path) => markPaths.has(path) || path === headPath),
        ));
        assert.ok(!report.findings.some(({ code, paths }) =>
          code === "scene-penetration" && paths.includes(headPath) &&
          paths.some((path) => markPaths.has(path)),
        ));
      }
    } finally {
      figure.dispose();
    }
  });

  test("registers every solid face mark and excludes only its fitted neighbors", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({
      evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture,
    });
    try {
      const head: THREE.Mesh = figure.drawing.parts.get("head")!;
      const helmet: THREE.Object3D = new THREE.Object3D();
      helmet.name = "helmet";
      figure.object.add(helmet);
      for (const opening of [0, 20]) {
        const previous: THREE.Object3D | undefined = face(figure)?.getObjectByName("human.cartoon.brow.left");
        const prior: ReturnType<typeof readCollisionJointedBody> = readCollisionJointedBody(figure.object);
        bindCollisionJointedBody(figure.object, {
          parts: [...(prior?.parts ?? [head]), ...(prior?.parts.includes(helmet) ? [] : [helmet])],
          exclusions: [...(prior?.exclusions ?? [[head, helmet] as const]),
            ...(previous === undefined ? [] : [[helmet, previous] as const]),
          ],
          give: 0,
        });
        figure.place({ posed: fixture.posed }, { jaw: { opening } });
        const current: THREE.Object3D | undefined = face(figure);
        const body: ReturnType<typeof readCollisionJointedBody> =
          readCollisionJointedBody(figure.object);
        assert.ok(current !== undefined && body !== undefined);
        const excluded = (a: THREE.Object3D, b: THREE.Object3D): boolean =>
          body.exclusions.some(([first, second]): boolean =>
            (first === a && second === b) || (first === b && second === a),
          );
        assert.ok(excluded(head, helmet));
        if (previous !== undefined) {
          assert.ok(excluded(helmet, current.getObjectByName("human.cartoon.brow.left")!));
          assert.equal(excluded(helmet, current.getObjectByName("human.cartoon.brow.right")!), false);
        }
        for (const [index, mark] of current.children.entries()) {
          assert.ok(mark instanceof THREE.Mesh);
          assert.ok(body.parts.includes(mark), mark.name);
          assert.ok(excluded(head, mark), mark.name);
          assert.equal(readCollisionTopology(mark.geometry)?.closed, true, mark.name);
          for (const other of current.children.slice(0, index))
            assert.ok(excluded(other, mark), `${other.name} / ${mark.name}`);
        }
        assert.ok(body.parts.every((part: THREE.Object3D): boolean =>
          !part.name.startsWith("human.cartoon.") || current.children.includes(part),
        ));
      }
    } finally {
      figure.dispose();
    }
  });

  test("builds the cartoon face once per head pose and expression, declaring its marks for collision", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({ evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture });
    try {
      figure.place({ posed: fixture.posed });
      const first: THREE.Object3D | undefined = face(figure);
      assert.ok(first !== undefined);
      assert.ok(readCollisionJointedBody(figure.object)?.parts.some((part: THREE.Object3D): boolean => part.name === "human.cartoon.nose"));
      figure.place({ posed: fixture.posed });
      assert.equal(face(figure), first);
      figure.place({ posed: fixture.posed }, undefined, { units: [], mouth: { tongue: {} } });
      const second: THREE.Object3D | undefined = face(figure);
      assert.notEqual(second, first);
      assert.equal(first.parent, null);
      assert.deepEqual(figure.unsupported, ["mouth.tongue"]);
    } finally {
      figure.dispose();
    }
  });

  test("skips cartoon face rebuilds on unchanged or equal-value inputs and detects in-place mutations", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({ evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture });
    let frontQueries: number = 0;
    const originalFrontAt: (y: number, z: number) => number | undefined = figure.drawing.head.frontAt;
    figure.drawing.head.frontAt = (y: number, z: number): number | undefined => {
      ++frontQueries;
      return originalFrontAt(y, z);
    };
    try {
      const gaze: NonNullable<Parameters<AutoMovieRenderHumanPolygon.IFigure["place"]>[1]> = {
        eyes: { left: { horizontal: 6, vertical: -2 }, right: { horizontal: 6, vertical: -2 } },
        jaw: { opening: 4, protrusion: 1, lateralExcursion: 0 },
      };
      const expression: NonNullable<Parameters<AutoMovieRenderHumanPolygon.IFigure["place"]>[2]> = {
        units: [{ unit: "lipCornerPuller", side: "both", intensity: 0.6 }],
        mouth: { lips: { lipTightener: { left: 0.2, right: 0.3 } } },
      };

      // Initial build queries head front once.
      figure.place({ posed: fixture.posed }, gaze, expression);
      const builtFace: THREE.Object3D | undefined = face(figure);
      const initialQueries: number = frontQueries;
      assert.ok(builtFace !== undefined && initialQueries > 0);

      // Same references and freshly allocated equal-value objects must reuse the mounted face with zero front queries.
      figure.place({ posed: fixture.posed }, gaze, expression);
      figure.place(
        { posed: fixture.posed },
        {
          eyes: { left: { horizontal: 6, vertical: -2 }, right: { horizontal: 6, vertical: -2 } },
          jaw: { opening: 4, protrusion: 1, lateralExcursion: 0 },
        },
        {
          units: [{ unit: "lipCornerPuller", side: "both", intensity: 0.6 }],
          mouth: { lips: { lipTightener: { left: 0.2, right: 0.3 } } },
        },
      );
      assert.equal(face(figure), builtFace);
      assert.equal(frontQueries, initialQueries);

      // In-place mutation of the caller's object must expose the changed dependency and rebuild.
      expression.units[0]!.intensity = 0.85;
      figure.place({ posed: fixture.posed }, gaze, expression);
      const rebuiltFace: THREE.Object3D | undefined = face(figure);
      assert.notEqual(rebuiltFace, builtFace);
      assert.ok(frontQueries > initialQueries);

      // Neutral repeated calls stay at zero rebuilds after switching back to neutral.
      figure.place({ posed: fixture.posed });
      const neutralFace: THREE.Object3D | undefined = face(figure);
      const afterNeutralQueries: number = frontQueries;
      figure.place({ posed: fixture.posed });
      figure.place({ posed: fixture.posed }, undefined, undefined);
      assert.equal(face(figure), neutralFace);
      assert.equal(frontQueries, afterNeutralQueries);
    } finally {
      figure.dispose();
    }
  });

  test("moves the pupils during changing gaze and preserves the other face marks and bindings", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({
      evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture,
    });
    try {
      figure.place({ posed: fixture.posed });
      const faceGroup: THREE.Object3D | undefined = face(figure);
      const pupil: THREE.Object3D | undefined = faceGroup?.getObjectByName("human.cartoon.pupil.left");
      const brow: THREE.Object3D | undefined = faceGroup?.getObjectByName("human.cartoon.brow.left");
      assert.ok(pupil instanceof THREE.Mesh && brow instanceof THREE.Mesh);
      const geometry: THREE.BufferGeometry = pupil.geometry;
      const eyebrow: THREE.BufferGeometry = brow.geometry;
      const start: number = pupil.geometry.boundingBox!.getCenter(new THREE.Vector3()).z;
      const prepared: ReturnType<typeof AutoMovieRenderHumanCartoon.prepareDriver> = AutoMovieRenderHumanCartoon.prepareDriver({
        seed: "gaze",
        gazeAt: (degrees: number) => ({ x: 1, y: 0, z: Math.tan(THREE.MathUtils.degToRad(degrees)) }),
      });
      assert(prepared.success);
      const drive: AutoMovieRenderHumanCartoon.FaceDriver = prepared.value;
      for (const horizontal of [10, 20, 30, 0]) {
        const sample: AutoMovieRenderHumanCartoon.IFaceSample = drive(horizontal, {
          position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 },
        });
        figure.place({ posed: fixture.posed }, { eyes: sample.head.eyes });
        assert.equal(face(figure), faceGroup);
        assert.equal(pupil.geometry, geometry);
        assert.equal(brow.geometry, eyebrow);
        assert.ok(readCollisionJointedBody(figure.object)?.parts.includes(pupil));
        assert.equal(readCollisionTopology(geometry)?.closed, true);
        const current: number = pupil.geometry.boundingBox!.getCenter(new THREE.Vector3()).z;
        if (horizontal > 0) assert.ok(current > start);
        else assert.ok(Math.abs(current - start) < 1e-7);
      }
    } finally {
      figure.dispose();
    }
  });

  test("refuses placement after dispose", (): void => {
    const figure: AutoMovieRenderHumanPolygon.IFigure = createRenderPolygonFigure({ evaluate: (): ReturnType<typeof createHumanPolygonFixture> => fixture });
    figure.dispose();
    figure.dispose();
    assert.throws((): void => figure.place({ posed: fixture.posed }), /disposed/u);
  });
});
