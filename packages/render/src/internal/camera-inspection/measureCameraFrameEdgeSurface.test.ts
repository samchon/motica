import assert from "node:assert/strict";
import { test } from "vitest";
import { BoxGeometry, Frustum, Matrix4, Mesh, PerspectiveCamera } from "three";

import { measureCameraFrameEdgeSurface } from "./measureCameraFrameEdgeSurface";

test("counts the visible cube's faces and refuses an exhausted triangle budget", () => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1));
  const measure = useSquareCamera(mesh);

  assert.deepEqual(measure(1000), {
    success: true,
    value: { type: "clear", triangles: 12 },
  });
  mesh.position.x = 5;
  const cut = measure(1000);
  assert.ok(cut.success && cut.value?.type === "cut");
  const fraction = cut.value.fraction;
  assert.ok(fraction !== undefined && fraction > 0 && fraction < 1);

  const noBudget = measure(0);
  assert.ok(!noBudget.success && noBudget.value === null);
  assert.equal(noBudget.errors[0]?.cause, "over-budget");
});

test("uses repeated readings when a mesh supplies its own live vertex positions", () => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1));
  const measure = useSquareCamera(mesh);
  const base = mesh.getVertexPosition.bind(mesh);
  const seen = new Set<number>();
  mesh.getVertexPosition = (index, target) => {
    const vertex = base(index, target);
    if (seen.has(index)) vertex.x += 7;
    seen.add(index);
    return vertex;
  };

  const live = measure(1000);
  assert.ok(live.success && live.value?.type === "cut");
  assert.equal(live.value.triangles, 12);
});

/** A centered 90-degree square camera has a 5-metre half-width at the cube. */
function useSquareCamera(mesh: Mesh) {
  const camera = new PerspectiveCamera(90, 1, 0.1, 100);
  camera.position.z = 5;
  camera.updateMatrixWorld(true);
  const projection = new Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const [left, right, bottom, top, , near] = new Frustum().setFromProjectionMatrix(projection).planes;
  assert.ok(left && right && bottom && top && near);
  return (triangleBudget: number) => {
    mesh.updateMatrixWorld(true);
    return measureCameraFrameEdgeSurface({
      meshes: [mesh],
      sides: [left, right, bottom, top],
      near,
      projection,
      triangleBudget,
    });
  };
}
