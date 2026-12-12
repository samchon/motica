import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRenderSoftPropFrame, IAutoMovieSoftBodySurface } from "@automovie/interface";
import * as THREE from "three";
import { nclose } from "@automovie/config";

import { AutoMovieRenderSceneLayout, AutoMovieRenderThreeKind } from "../../index";

import { readBoundCollisionCord } from "../collision-inspection/readBoundCollisionCord";
import type { IAutoMovieRenderSceneSoftProps } from "../../scene/IAutoMovieRenderSceneSoftProps";
import { buildSceneSoftProps } from "./buildSceneSoftProps";

const sheet: IAutoMovieSoftBodySurface = {
  domain: "sheet",
  step: 1,
  mesh: {
    positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    normals: [0, 1, 0, 0, 1, 0, 0, 1, 0],
    uvs: [0, 0, 1, 0, 0, 1],
    indices: [0, 2, 1],
    skin: null,
  },
  bounds: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 0, z: 1 } },
};

function rope(positions: number[]): IAutoMovieSoftBodySurface {
  return { domain: "rope", step: 1, bounds: null, mesh: { positions, normals: null, uvs: null, indices: null, skin: null } };
}

function frame(subject: string, surface: IAutoMovieSoftBodySurface, cordRadius?: number): IAutoMovieRenderSoftPropFrame {
  return cordRadius === undefined ? { subject, surface, status: "solved" } : { subject, surface, status: "solved", cordRadius };
}

describe("buildSceneSoftProps", (): void => {
  test("mounts each subject once, shadow-participating, and updates it in place", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const props: IAutoMovieRenderSceneSoftProps = AutoMovieRenderSceneLayout.buildSoftProps(scene);
    props.update([frame("cloth", sheet)]);
    const [cloth] = scene.children;
    assert.ok(cloth !== undefined);
    assert.deepEqual([scene.children.length, cloth.name, cloth.castShadow, cloth.receiveShadow], [1, "soft:cloth", true, true]);
    props.update([frame("cloth", { ...sheet, step: 2 })]);
    assert.deepEqual(scene.children, [cloth]);
    assert.equal(cloth.userData.step, 2);
  });

  test("draws a cord as a tube and binds the particles it was drawn through for collision", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const props: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(scene);
    props.update([frame("line", rope([0, 0, 0, 1, 0, 0, 2, 0, 0]), 0.1)]);
    const [line] = scene.children;
    assert.ok(line instanceof THREE.Mesh);
    // Three rings of nine vertices.
    assert.equal(line.geometry.getAttribute("position").count, 27);
    assert.deepEqual(readBoundCollisionCord(line), { radius: 0.1, points: [0, 0, 0, 1, 0, 0, 2, 0, 0] });
    // A frame drawn as a plain surface drops the binding.
    props.update([frame("line", sheet)]);
    assert.equal(readBoundCollisionCord(line), undefined);
  });

  test("removes and retires subjects a frame omits", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const props: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(scene);
    props.update([frame("a", sheet), frame("b", sheet)]);
    const [first, second] = scene.children;
    assert.ok(second instanceof THREE.Mesh);
    let retired: boolean = false;
    second.geometry.addEventListener("dispose", (): void => {
      retired = true;
    });
    props.update([frame("a", sheet)]);
    assert.deepEqual(scene.children, [first]);
    assert.equal(retired, true);
  });

  test("refuses blank and repeated subjects before mounting anything", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const props: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(scene);
    assert.throws((): void => props.update([frame(" ", sheet)]), /Invalid or repeated soft prop subject/u);
    assert.throws((): void => props.update([frame("a", sheet), frame("a", sheet)]), /Invalid or repeated soft prop subject/u);
    assert.equal(scene.children.length, 0);
  });

  test("empties the scene on dispose and refuses later frames", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const props: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(scene);
    props.update([frame("a", sheet)]);
    props.dispose();
    props.dispose();
    assert.equal(scene.children.length, 0);
    assert.throws((): void => props.update([]), /closed/u);
  });
});

describe("cloth", (): void => {
  /**
   * Mount one cloth at its first frame, then update it in place beside a rigid
   * node.
   *
   * Scenarios:
   *
   * 1. At each of two film instants, the cloth's position attribute holds the
   *    supplied panel.
   * 2. The second frame uses the same mesh and retains the rigid node as the first
   *    child.
   * 3. After disposal only the rigid node remains and updates are refused.
   *
   */
  test("mounts one cloth at its first frame and updates it in place beside a rigid node", (): void => {
    const root: THREE.Scene = new THREE.Scene();
    const rigid: THREE.Group = new THREE.Group();
    root.add(rigid);
    const first: IAutoMovieRenderSoftPropFrame = cloth(0.5, "rest");
    const second: IAutoMovieRenderSoftPropFrame = cloth(0.75, "solved");
    const soft: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(root);
    try {
      soft.update([first]);
      const mesh: THREE.Object3D | undefined = root.getObjectByName("soft:cloth");
      const initialSurface: boolean = matches(mesh, first);
      soft.update([second]);
      assert.ok(
          initialSurface &&
          mesh?.parent === root &&
          root.getObjectByName("soft:cloth") === mesh &&
          root.children[0] === rigid &&
          matches(mesh, second),
      );
    } finally {
      soft.dispose();
    }
    assert.ok( root.children.length === 1 && root.children[0] === rigid,
    );
    assert.throws((): void =>
      soft.update([first]),
    );
  });

  /** All authored cloth coordinates are exact even after conversion to float32. */
  const CLOTH_TOLERANCE: number = 0;

  /** Four vertices of an authored unit square at the given world height. */
  function cloth(
    y: number,
    status: IAutoMovieRenderSoftPropFrame["status"],
  ): IAutoMovieRenderSoftPropFrame {
    return {
      subject: "cloth",
      status,
      surface: {
        domain: "cloth-lattice",
        step: status === "rest" ? 0 : 1,
        bounds: { min: { x: 0, y, z: 0 }, max: { x: 1, y, z: 1 } },
        mesh: {
          positions: [0, y, 0, 1, y, 0, 0, y, 1, 1, y, 1],
          normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
          uvs: [0, 0, 1, 0, 0, 1, 1, 1],
          indices: [0, 2, 1, 1, 2, 3],
          skin: null,
        },
      },
    };
  }

  /** Compare the visible position attribute and source status to one frame. */
  function matches(
    object: THREE.Object3D | undefined,
    frame: IAutoMovieRenderSoftPropFrame,
  ): boolean {
    if (object === undefined || !AutoMovieRenderThreeKind.isMesh(object))
      return false;
    const positions: ArrayLike<number> =
      object.geometry.getAttribute("position").array;
    return (
      positions.length === frame.surface.mesh.positions.length &&
      frame.surface.mesh.positions.every(
        (expected: number, index: number): boolean =>
          nclose(positions[index]!, expected, CLOTH_TOLERANCE),
      ) &&
      object.visible &&
      object.userData.status === frame.status
    );
  }
});
