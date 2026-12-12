import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieFluidSurface } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFluidSurfaceObject } from "../../scene/IAutoMovieRenderFluidSurfaceObject";
import { buildFluidSurface } from "./buildFluidSurface";

function surface(step: number, bounds: IAutoMovieFluidSurface["bounds"]): IAutoMovieFluidSurface {
  return {
    domain: "pond",
    step,
    mesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
      normals: [0, 1, 0, 0, 1, 0, 0, 1, 0],
      uvs: [0, 0, 1, 0, 0, 1],
      indices: [0, 2, 1],
      skin: null,
    },
    bounds,
    flow: [step, 0, 0, 0, 0, 0],
  };
}

const wet: IAutoMovieFluidSurface["bounds"] = { min: { x: -1, y: 0, z: -2 }, max: { x: 3, y: 0, z: 2 } };

describe("buildFluidSurface", (): void => {
  /**
   * Verify framing and culling of the wet mesh.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads the mesh, bounding box and sphere the built surface supplies to the renderer.
   * @evidence contracts/development/testing.md#independent-expectations The supplied corners define the box and the sphere radius is half their diagonal.
   */
  test("uploads the mesh, flow and step, and culls and frames by the wet bounds", (): void => {
    const built: IAutoMovieRenderFluidSurfaceObject = buildFluidSurface({ surface: surface(4, wet), mode: "flowing" });
    const mesh: THREE.Mesh = built.object;
    const geometry: THREE.BufferGeometry = mesh.geometry;
    const index: THREE.BufferAttribute | null = geometry.getIndex();
    const box: THREE.Box3 | null = geometry.boundingBox;
    const sphere: THREE.Sphere | null = geometry.boundingSphere;
    assert.ok(index !== null && box !== null && sphere !== null);
    assert.deepEqual(Array.from(geometry.getAttribute("aFlow").array), [4, 0, 0, 0, 0, 0]);
    assert.deepEqual(Array.from(index.array), [0, 2, 1]);
    assert.deepEqual(box.min.toArray(), [-1, 0, -2]);
    assert.deepEqual(box.max.toArray(), [3, 0, 2]);
    // Centre (1, 0, 0); radius half the diagonal |(4, 0, 4)|, 2√2.
    assert.deepEqual(sphere.center.toArray(), [1, 0, 0]);
    assert.ok(Math.abs(sphere.radius - 2 * Math.SQRT2) < 1e-12);
    assert.deepEqual([mesh.name, mesh.visible, mesh.userData.step, mesh.userData.flowing], ["water:pond", true, 4, true]);
    built.dispose();
  });

  test("hides a dry frame and rewrites the same storage for a frame of the same size", (): void => {
    const built: IAutoMovieRenderFluidSurfaceObject = buildFluidSurface({ surface: surface(1, wet) });
    const mesh: THREE.Mesh = built.object;
    const flow: THREE.TypedArray = mesh.geometry.getAttribute("aFlow").array;
    const box: THREE.Box3 | null = mesh.geometry.boundingBox;
    const sphere: THREE.Sphere | null = mesh.geometry.boundingSphere;
    assert.ok(box !== null && sphere !== null);
    built.update(surface(2, null));
    assert.equal(mesh.geometry.getAttribute("aFlow").array, flow);
    assert.deepEqual(Array.from(flow), [2, 0, 0, 0, 0, 0]);
    // Without a mode the surface is not flowing, whatever later frames carry.
    assert.deepEqual([mesh.visible, mesh.geometry.boundingSphere?.radius, mesh.userData.step, mesh.userData.flowing], [false, 0, 2, false]);
    assert.ok(box.isEmpty());
    built.update(surface(3, { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 0, z: 1 } }));
    assert.equal(mesh.geometry.boundingBox, box);
    assert.equal(mesh.geometry.boundingSphere, sphere);
    assert.deepEqual(box.max.toArray(), [1, 0, 1]);
    assert.deepEqual(sphere.center.toArray(), [0.5, 0, 0.5]);
    assert.equal(mesh.visible, true);
    built.dispose();
  });

  test("refuses a surface of another domain", (): void => {
    const built: IAutoMovieRenderFluidSurfaceObject = buildFluidSurface({ surface: surface(1, wet) });
    assert.throws((): void => built.update({ ...surface(2, wet), domain: "lake" }), /cannot upload a surface of "lake"/u);
  });

  test("disposes the material it created and leaves a borrowed one", (): void => {
    const borrowed: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    let borrowedDisposed: boolean = false;
    borrowed.addEventListener("dispose", (): void => {
      borrowedDisposed = true;
    });
    const sharing: IAutoMovieRenderFluidSurfaceObject = buildFluidSurface({ surface: surface(1, wet), material: borrowed });
    sharing.dispose();
    assert.equal(borrowedDisposed, false);
    const owning: IAutoMovieRenderFluidSurfaceObject = buildFluidSurface({ surface: surface(1, wet) });
    const owned: THREE.Material | THREE.Material[] = owning.object.material;
    assert.ok(owned instanceof THREE.Material);
    let ownedDisposed: boolean = false;
    owned.addEventListener("dispose", (): void => {
      ownedDisposed = true;
    });
    owning.dispose();
    assert.equal(ownedDisposed, true);
  });
});
