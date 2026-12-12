import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRenderNode } from "@automovie/engine";
import type { IAutoMovieModel, IAutoMovieSurfaceGraphic, IAutoMovieSurfaceGraphicTrack, IAutoMovieTransform } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFilmResponseRenderer } from "../../scene/IAutoMovieRenderFilmResponseRenderer";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderPrepareSurfaceGraphicsProps } from "../../scene/IAutoMovieRenderPrepareSurfaceGraphicsProps";
import type { IAutoMovieRenderSurfaceGraphicsObject } from "../../scene/IAutoMovieRenderSurfaceGraphicsObject";
import { prepare } from "./prepare";
import { SURFACE_GRAPHIC_KEY } from "./SURFACE_GRAPHIC_KEY";

const identity: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };

function kiosk(kind: "surface" | "handle"): IAutoMovieModel {
  return {
    id: "kiosk",
    name: null,
    origin: "generated",
    parts: [],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
    affordances: [{ id: "screen", kind, frame: { ...identity, translation: { x: 0, y: 1, z: 0 } }, extent: null, width: 2, depth: 1 }],
  };
}

const plain: IAutoMovieSurfaceGraphic = { emission: { kind: "emissive", luminance: 100 }, background: { r: 0, g: 0, b: 0, a: null, hex: null }, layers: [] };
const fed: IAutoMovieSurfaceGraphic = { ...plain, layers: [{ kind: "feed", camera: "lobby", pixels: 32, x: 0, y: 0, width: 1, height: 1 }] };

function setup(
  keys: IAutoMovieSurfaceGraphicTrack.IKey[],
  model: IAutoMovieModel = kiosk("surface"),
  parts: ReadonlyMap<string, THREE.Object3D> = new Map(),
): [IAutoMovieRenderPrepareSurfaceGraphicsProps, IAutoMovieRenderModelObject] {
  const prop: IAutoMovieRenderModelObject = { object: new THREE.Group(), bones: new Map(), parts };
  for (const part of parts.values()) prop.object.add(part);
  return [
    {
      shot: { surfaceGraphics: [{ node: "booth", surface: "screen", keys }], duration: 2 },
      scene: { nodes: [{ id: "booth", model: "kiosk", transform: identity, motion: null, pose: null }] },
      models: [model],
      resolveNode: (id: string): IAutoMovieRenderModelObject | undefined => (id === "booth" ? prop : undefined),
    },
    prop,
  ];
}

function keyGroups(prop: IAutoMovieRenderModelObject): THREE.Object3D[] {
  const [root] = prop.object.children;
  const [lifted] = root?.children ?? [];
  return lifted?.children ?? [];
}

function renderer(onRender: (target: THREE.WebGLRenderTarget | null) => void): IAutoMovieRenderFilmResponseRenderer {
  let target: THREE.WebGLRenderTarget | null = null;
  return {
    render: (): void => onRender(target),
    getRenderTarget: (): THREE.WebGLRenderTarget | null => target,
    setRenderTarget: (next: THREE.WebGLRenderTarget | null): void => {
      target = next;
    },
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
    autoClear: true,
    shadowMap: { autoUpdate: true },
  };
}

async function mounted(props: Parameters<typeof prepare>[0]): Promise<IAutoMovieRenderSurfaceGraphicsObject> {
  const prepared: Awaited<ReturnType<typeof prepare>> = await prepare(props);
  assert(prepared.success);
  return prepared.value;
}

describe("prepare", (): void => {
  test("mounts one tagged root per track at the surface frame, its keys lifted and hidden", async (): Promise<void> => {
    const [props, prop] = setup([{ time: 0, graphic: plain }, { time: 1, graphic: plain }]);
    await mounted(props);
    const [root] = prop.object.children;
    assert.ok(root !== undefined);
    assert.deepEqual(
      [root.name, root.userData[SURFACE_GRAPHIC_KEY], root.position.toArray()],
      [AutoMovieEngineRenderNode.autoMovieSurfaceGraphicNodeName("booth", "screen"), true, [0, 1, 0]],
    );
    assert.equal(root.children[0]?.position.y, 0.0005);
    assert.deepEqual(keyGroups(prop).map((group: THREE.Object3D): boolean => group.visible), [false, false]);
  });

  test("mounts a surface riding an articulation on its carrier part, so it turns with the part", async (): Promise<void> => {
    // A leaf hinged at x = 1 carries a face 0.5 m further out, just above it.
    const folding: IAutoMovieModel = {
      ...kiosk("surface"),
      parts: [
        {
          id: "leaf",
          name: null,
          geometry: { type: "primitive", shape: { type: "box", width: 1, height: 0.02, depth: 1 } },
          material: null,
          attachedBone: null,
          transform: { ...identity, translation: { x: 1, y: 0, z: 0 } },
        },
      ],
      affordances: [
        { id: "fold", kind: "hinge", frame: { ...identity, translation: { x: 1, y: 0, z: 0 } }, extent: null, parts: ["leaf"] },
        { id: "screen", kind: "surface", rides: "fold", frame: { ...identity, translation: { x: 1.5, y: 0.01, z: 0 } }, extent: null, width: 1, depth: 1 },
      ],
    };
    const leaf: THREE.Group = new THREE.Group();
    leaf.position.set(1, 0, 0);
    const [props, prop] = setup([{ time: 0, graphic: plain }], folding, new Map([["leaf", leaf]]));
    await mounted(props);
    const root: THREE.Object3D | undefined = leaf.children[0];
    assert.ok(root !== undefined && root.userData[SURFACE_GRAPHIC_KEY] === true);
    prop.object.updateMatrixWorld(true);
    assert.deepEqual(root.getWorldPosition(new THREE.Vector3()).toArray(), [1.5, 0.01, 0]);
    // A quarter turn about +Y takes the leaf's +X to -Z.
    leaf.rotateY(Math.PI / 2);
    prop.object.updateMatrixWorld(true);
    const turned: number[] = root.getWorldPosition(new THREE.Vector3()).toArray();
    assert.ok([1, 0.01, -0.5].every((value: number, axis: number): boolean => Math.abs(turned[axis]! - value) < 1e-12), String(turned));
  });

  test("shows the key in force at each time inside the shot and refuses times outside it", async (): Promise<void> => {
    const [props, prop] = setup([{ time: 0, graphic: plain }, { time: 1, graphic: plain }]);
    const graphics: IAutoMovieRenderSurfaceGraphicsObject = await mounted(props);
    graphics.apply(0.5);
    assert.deepEqual(keyGroups(prop).map((group: THREE.Object3D): boolean => group.visible), [true, false]);
    graphics.apply(1.5);
    assert.deepEqual(keyGroups(prop).map((group: THREE.Object3D): boolean => group.visible), [false, true]);
    assert.throws((): void => graphics.apply(2), RangeError);
    assert.throws((): void => graphics.apply(-0.25), RangeError);
  });

  test("refuses a track whose affordance is not a sized surface, and an image nothing can load", async (): Promise<void> => {
    const [handle, prop] = setup([{ time: 0, graphic: plain }], kiosk("handle"));
    const refused: Awaited<ReturnType<typeof prepare>> = await prepare(handle);
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, /names no sized "surface" affordance of model "kiosk"/u);
    assert.equal(refused.value, null);
    assert.equal(prop.object.children.length, 0);
    const [unloadable] = setup([{ time: 0, graphic: { ...plain, layers: [{ kind: "image", asset: "poster.png", fit: "stretch", x: 0, y: 0, width: 1, height: 1 }] } }]);
    await assert.rejects(prepare(unloadable), /neither carried by model "kiosk" nor loadable without an image loader/u);
  });

  test("draws a shown feed through its camera at the target's aspect and puts back the target and aspect", async (): Promise<void> => {
    const [props] = setup([{ time: 0, graphic: fed }]);
    const graphics: IAutoMovieRenderSurfaceGraphicsObject = await mounted(props);
    const lobby: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(50, 0.5);
    const drawn: [number, number][] = [];
    const host: IAutoMovieRenderFilmResponseRenderer = renderer((target: THREE.WebGLRenderTarget | null): void => {
      assert.ok(target !== null);
      drawn.push([lobby.aspect, target.width / target.height]);
    });
    // Hidden keys draw nothing.
    graphics.renderFeeds(host, new THREE.Scene(), (): THREE.Camera => lobby);
    assert.equal(drawn.length, 0);
    graphics.apply(0);
    graphics.renderFeeds(host, new THREE.Scene(), (id: string): THREE.Camera | undefined => (id === "lobby" ? lobby : undefined));
    assert.equal(drawn.length, 1);
    assert.equal(drawn[0][0], drawn[0][1]);
    assert.deepEqual([lobby.aspect, host.getRenderTarget()], [0.5, null]);
  });

  test("refuses an unbuilt feed camera and still restores the render target", async (): Promise<void> => {
    const [props] = setup([{ time: 0, graphic: fed }]);
    const graphics: IAutoMovieRenderSurfaceGraphicsObject = await mounted(props);
    graphics.apply(0);
    const host: IAutoMovieRenderFilmResponseRenderer = renderer((): void => {});
    assert.throws((): void => graphics.renderFeeds(host, new THREE.Scene(), (): undefined => undefined), /Surface feed camera "lobby" is not built/u);
    assert.equal(host.getRenderTarget(), null);
  });

  test("unmounts every root once on dispose", async (): Promise<void> => {
    const [props, prop] = setup([{ time: 0, graphic: plain }]);
    const graphics: IAutoMovieRenderSurfaceGraphicsObject = await mounted(props);
    graphics.dispose();
    graphics.dispose();
    assert.equal(prop.object.children.length, 0);
  });
});
