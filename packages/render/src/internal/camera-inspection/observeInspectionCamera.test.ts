import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineProductionValidation } from "@automovie/engine";
import type { IAutoMovieCameraInspection } from "@automovie/interface";
import { AutoMovieRenderInspectionCamera } from "../../index";
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from "three";

import { nclose } from "@automovie/config";

/**
 * A required box is checked against actual delivery projection and depth while
 * sparse opaque witnesses and exact pixel-occlusion policy stay separate.
 *
 * 1. A shifted box survives the wide frame and lies wholly outside a narrower
 *    delivery frame and a left-hand crop. In the square frame, unit boxes at
 *    depth 5 m centred at x 3.5, 5 and 6.5 m are `possible`, `crosses-side` and
 *    `outside`. Near- and far-plane exclusions have distinct outcomes, even on
 *    the optical axis.
 * 2. An opaque wall blocks all sampled target rays. Stacked walls select the
 *    closest blocker on the camera's layers. A coplanar wall gives no strict
 *    witness. Sliding the wall to one side gives both blocked and clear
 *    witnesses. Alpha-tested geometry and a low budget leave occlusion unmeasured.
 * 3. An exact 25/100 pixel loss passes an inclusive 25% threshold and fails a
 *    lower threshold. Zero and invalid pixel counts have distinct states.
 *
 */
test("observes a camera's framing, clipping and pixel coverage", (): void => {
  const scene: Scene = new Scene();
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 2, 1, 20);
  const geometry: BoxGeometry = new BoxGeometry(1, 1, 1);
  const beauty: MeshBasicMaterial = new MeshBasicMaterial();
  const target: Mesh = new Mesh(geometry, beauty);
  scene.add(target);
  function observe(
    triangleBudget: number = 0,
  ): IAutoMovieCameraInspection.IResult {
    return AutoMovieRenderInspectionCamera.observe({
      scene,
      camera,
      target,
      triangleBudget,
    });
  }

  target.position.set(7, 0, -5);
  assert.deepEqual(observe().framing, "possible");
  camera.aspect = 1;
  camera.updateProjectionMatrix();
  assert.deepEqual(observe().framing,
    "outside",
  );
  const pixels = AutoMovieRenderInspectionCamera.measurePlacedPixels(
    {
      scene,
      camera,
      width: 80,
      height: 60,
      mode: "viewer",
      time: { filmTime: 0 },
    },
    target,
  );
  assert.ok(!pixels.success && pixels.value === null);
  assert.equal(pixels.errors[0]?.path, "$input.sample.auditRaster");
  assert.equal(pixels.errors[0]?.reason, "Native placed pixels require a capture or delivery renderer audit.");
  for (const [x, framing] of [
    [3.5, "possible"],
    [5, "crosses-side"],
    [6.5, "outside"],
  ] as const) {
    target.position.set(x, 0, -5);
    assert.deepEqual(observe().framing,
      framing,
    );
  }
  target.position.set(7, 0, -5);
  camera.setViewOffset(200, 100, 0, 0, 100, 100);
  assert.deepEqual(observe().framing,
    "outside",
  );
  camera.clearViewOffset();

  target.position.set(0, 0, -0.25);
  assert.deepEqual(observe().framing,
    "before-near",
  );
  target.position.z = -22;
  assert.deepEqual(observe().framing,
    "past-far",
  );
  target.position.z = -1;
  assert.deepEqual(observe().framing,
    "possible",
  );

  target.position.z = -5;
  const blockerMaterial: MeshBasicMaterial = new MeshBasicMaterial();
  const wall: Mesh = new Mesh(geometry, blockerMaterial);
  wall.position.set(0, 0, -3);
  wall.scale.set(2, 2, 0.1);
  scene.add(wall);
  const blocked: IAutoMovieCameraInspection.IOcclusion = observe(24).occlusion;
  assert.ok(blocked.status === "witnesses" &&
      blocked.samples.blocked > 0 &&
      blocked.samples.clear === 0 &&
      blocked.samples.blocker !== undefined &&
      nclose(blocked.samples.blocker.z, -2.95),
  );
  assert.deepEqual(observe(23).occlusion.status,
    "unmeasured",
  );
  const fartherWall: Mesh = new Mesh(geometry, blockerMaterial);
  fartherWall.position.z = -4;
  fartherWall.scale.copy(wall.scale);
  scene.remove(wall);
  scene.add(fartherWall, wall);
  const stacked: IAutoMovieCameraInspection.IOcclusion = observe(36).occlusion;
  assert.ok(stacked.status === "witnesses" &&
      stacked.samples.blocked === 9 &&
      stacked.samples.blocker !== undefined &&
      nclose(stacked.samples.blocker.z, -2.95),
  );
  wall.layers.set(1);
  const onCameraLayer: IAutoMovieCameraInspection.IOcclusion =
    observe(36).occlusion;
  assert.ok(onCameraLayer.status === "witnesses" &&
      onCameraLayer.samples.blocked === 9 &&
      onCameraLayer.samples.blocker !== undefined &&
      nclose(onCameraLayer.samples.blocker.z, -3.95),
  );
  wall.layers.set(0);
  scene.remove(fartherWall);
  wall.position.z = -4.55;
  assert.deepEqual(observe(24).occlusion.status,
    "unmeasured",
  );
  wall.position.z = -3;
  wall.position.x = -1.05;
  const partial: IAutoMovieCameraInspection.IOcclusion = observe(24).occlusion;
  assert.ok(partial.status === "witnesses" &&
      partial.samples.blocked > 0 &&
      partial.samples.clear > 0,
  );
  blockerMaterial.alphaTest = 0.5;
  assert.deepEqual(observe(24).occlusion.status,
    "unmeasured",
  );

  function exact(
    isolated: number,
    visible: number,
    maxOcclusionRatio: number,
  ): IAutoMovieCameraInspection.IOcclusion {
    return AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection(
      {
        framing: "possible",
        maxOcclusionRatio,
        pixels: { isolated, visible },
      },
    ).occlusion;
  }
  assert.deepEqual(exact(100, 75, 0.25).status,
    "within-limit",
  );
  const exceeded: IAutoMovieCameraInspection.IOcclusion = exact(100, 75, 0.2);
  assert.ok(exceeded.status === "above-limit" && nclose(exceeded.ratio, 0.25),
  );
  assert.deepEqual(exact(0, 0, 0).status,
    "no-target-pixels",
  );
  assert.deepEqual(exact(20, 21, 0).status,
    "unmeasured",
  );
  camera.projectionMatrix.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  assert.deepEqual(observe().framing,
    "unavailable",
  );

  geometry.dispose();
  beauty.dispose();
  blockerMaterial.dispose();
});
