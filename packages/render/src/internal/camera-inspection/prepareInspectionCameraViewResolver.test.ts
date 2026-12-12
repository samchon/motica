import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieRenderInspectionCamera,
  AutoMovieRenderInspectionRequest,
  AutoMovieRenderThreeKind,
} from "../../index";
import * as THREE from "three";

/**
 * `AutoMovieRenderInspectionCamera.resolveView` turns a view into the camera
 * that draws it and the record of that camera.
 *
 * Scenarios:
 *
 * 1. The film view is the film camera itself.
 * 2. A fixed view at (0, 0, 5) aimed at the origin is a perspective camera of the
 *    film's lens, recorded at that position and target.
 * 3. A fixed view at 0.1 m per pixel on a 50 pixel picture is orthographic with a
 *    half height of 2.5 m and records 0.1 m per pixel.
 * 4. A subject's own view is read at the drawn second and takes no switch.
 * 5. A named view with nothing to frame, an unknown name and a picture of no size
 *    are refused.
 * 6. A crop or zoom changes the exact key while preserving the lens summary.
 * 7. A reused camera takes a new raster, fixed view and fitted bounds without
 *    rewriting its prior record or mutating another purpose's camera.
 *
 */
test("resolves inspection views into cameras keyed by their projection", (): void => {
  const film: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    40,
    2,
    0.1,
    100,
  );
  function resolve(
    text: string,
    patch: Partial<AutoMovieRenderInspectionCamera.IResolveViewProps> = {},
    resolveView: typeof AutoMovieRenderInspectionCamera.resolveView =
      AutoMovieRenderInspectionCamera.resolveView,
  ): AutoMovieRenderInspectionCamera.IResolveViewResult {
    return resolveView({
      view: AutoMovieRenderInspectionRequest.parseView(text),
      text,
      bounds: null,
      camera: film,
      seconds: 0,
      width: 100,
      height: 50,
      ...patch,
    });
  }
  assert.ok(resolve("film").camera === film);
  const crop: THREE.PerspectiveCamera = film.clone();
  crop.setViewOffset(100, 50, 0, 0, 50, 50);
  const zoom: THREE.PerspectiveCamera = film.clone();
  zoom.zoom = 2;
  zoom.updateProjectionMatrix();
  const point: THREE.Vector3 = new THREE.Vector3(
    0.7 * 5 * Math.tan((20 * Math.PI) / 180) * 2,
    0,
    -5,
  );
  const keys: Set<string> = new Set();
  for (const [camera, expected] of [
    [film, 0.7],
    [crop, 2.4],
    [zoom, 1.4],
  ] as const) {
    const { record } = resolve("film", { camera });
    assert.deepEqual(record.fovDeg, 40);
    assert.ok(Math.abs(point.clone().project(camera).x - expected) < CAMERA_TOLERANCE,
    );
    const key: string | null = AutoMovieRenderInspectionCamera.projectionKey(
      record.projectionIdentity,
    );
    assert.ok(key !== null);
    keys.add(key!);
  }
  assert.deepEqual(keys.size, 3);
  assert.deepEqual(AutoMovieRenderInspectionCamera.projectionKey(undefined),
    null,
  );

  const fixed = resolve("0,0,5:0,0,0");
  assert.deepEqual([
      fixed.record.projection,
      fixed.record.position,
      fixed.record.target,
      fixed.record.fovDeg,
    ],
    ["perspective", { x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 0 }, 40],
  );
  const ortho = resolve("0,0,5:0,0,0@ortho=0.1");
  assert.deepEqual(ortho.record.projection,
    "orthographic",
  );
  assert.ok(ortho.record.metresPerPixel !== null &&
      Math.abs(ortho.record.metresPerPixel - 0.1) < CAMERA_TOLERANCE &&
      AutoMovieRenderThreeKind.isOrthographicCamera(ortho.camera) &&
      Math.abs(ortho.camera.top - 2.5) < CAMERA_TOLERANCE,
  );

  const own = resolve("walk", {
    views: {
      walk: (seconds: number) => ({
        position: { x: seconds, y: 0, z: 5 },
        target: { x: seconds, y: 0, z: 0 },
      }),
    },
    seconds: 3,
  });
  assert.deepEqual(own.record.position, { x: 3, y: 0, z: 5 });
  assert.throws((): void => {
    resolve("walk@follow", {
      views: {
        walk: () => ({
          position: { x: 0, y: 0, z: 5 },
          target: { x: 0, y: 0, z: 0 },
        }),
      },
    });
  });
  assert.throws((): void => {
    resolve("front");
  });
  assert.throws((): void => {
    resolve("sideways");
  });
  const actor: Pick<AutoMovieRenderInspectionCamera.IResolveViewProps, "bounds"> = {
    bounds: { min: { x: 1, y: 2, z: 3 }, max: { x: 2, y: 4, z: 6 } },
  };
  const side = resolve("side@focus=actor@follow", actor).record;
  const right = resolve("right@focus=actor@follow", actor).record;
  assert.deepEqual([side.position, side.target], [right.position, right.target]);
  assert.ok(side.position.x > side.target.x);
  assert.throws((): void => {
    resolve("film", { width: 0 });
  });

  const shown: typeof AutoMovieRenderInspectionCamera.resolveView =
    AutoMovieRenderInspectionCamera.createViewResolver();
  const held: typeof AutoMovieRenderInspectionCamera.resolveView =
    AutoMovieRenderInspectionCamera.createViewResolver();
  const first = resolve("0,0,5:0,0,0@ortho=0.1", {}, shown);
  const other = resolve("0,0,5:0,0,0@ortho=0.1", {}, held);
  const resized = resolve("0,0,8:0,0,0@ortho=0.2", { height: 100 }, shown);
  assert.ok(first.camera === resized.camera &&
      other.camera.id !== resized.camera.id &&
      Math.abs(other.camera.position.z - 5) < CAMERA_TOLERANCE &&
      Math.abs(resized.camera.position.z - 8) < CAMERA_TOLERANCE,
  );
  assert.ok(AutoMovieRenderThreeKind.isOrthographicCamera(resized.camera) &&
      Math.abs(resized.camera.top - 10) < CAMERA_TOLERANCE &&
      Math.abs(resized.camera.near - 2) < CAMERA_TOLERANCE &&
      Math.abs(resized.camera.far - 28) < CAMERA_TOLERANCE &&
      Math.abs(first.record.position.z - 5) < CAMERA_TOLERANCE &&
      Math.abs((first.record.projectionIdentity?.viewToClip[5] ?? 0) - 0.4) <
        CAMERA_TOLERANCE,
  );
  const fitted = resolve(
    "front@ortho@follow",
    {
      bounds: { min: { x: -1, y: -2, z: -1 }, max: { x: 1, y: 2, z: 1 } },
    },
    shown,
  );
  assert.ok(fitted.camera === resized.camera &&
      AutoMovieRenderThreeKind.isOrthographicCamera(fitted.camera) &&
      Math.abs(fitted.camera.top - 2.5) < CAMERA_TOLERANCE,
  );
});

test("fits a centimetre-scale named orthographic subject and frames degenerate bounds", (): void => {
  const text: string = "right@ortho@focus=set/insect";
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  function resolve(bounds: AutoMovieRenderInspectionCamera.IResolveViewProps["bounds"]): AutoMovieRenderInspectionCamera.IResolveViewResult {
    return AutoMovieRenderInspectionCamera.resolveView({
      view: AutoMovieRenderInspectionRequest.parseView(text), text, bounds,
      camera, seconds: 0, width: 960, height: 960,
    });
  }
  const min = { x: 1, y: 2, z: 3 };
  const max = { x: 1.02, y: 2.03, z: 3.04 };
  const small = resolve({ min, max });
  assert.ok(AutoMovieRenderThreeKind.isOrthographicCamera(small.camera));
  // Looking from +X, 4 cm of width fits with a 1.25 margin.
  assert.ok(Math.abs(small.camera.top - 0.025) < CAMERA_TOLERANCE);
  assert.ok(Math.abs(small.record.metresPerPixel! * 960 - 0.05) < CAMERA_TOLERANCE);
  assert.ok(Math.abs(small.camera.near - Math.hypot(0.01, 0.015, 0.02) / 2) < CAMERA_TOLERANCE);
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y])
      for (const z of [min.z, max.z]) {
        const point: THREE.Vector3 = new THREE.Vector3(x, y, z).project(small.camera);
        assert.ok(Math.abs(point.x) <= 0.8 + CAMERA_TOLERANCE);
        assert.ok(Math.abs(point.y) <= 0.8 + CAMERA_TOLERANCE);
        assert.ok(Math.abs(point.z) <= 1);
      }
  // A point uses the half-metre default, and an end-on two-metre line its own radius.
  const point = resolve({ min, max: min });
  const line = resolve({ min, max: { ...min, x: min.x + 2 } });
  assert.ok(Math.abs(point.record.metresPerPixel! * 960 - 1.25) < CAMERA_TOLERANCE);
  assert.ok(Math.abs(line.record.metresPerPixel! * 960 - 2.5) < CAMERA_TOLERANCE);
});

/** Tolerance of the recorded camera. */
const CAMERA_TOLERANCE: number = 1e-9;
