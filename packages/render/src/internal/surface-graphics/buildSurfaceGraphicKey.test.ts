import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieColor, IAutoMovieFont, IAutoMovieSurfaceGraphic, IAutoMovieSurfaceGraphicLayer } from "@automovie/interface";
import * as THREE from "three";

import { buildSurfaceGraphicKey } from "./buildSurfaceGraphicKey";

const ORDER: number = -1_000_000;
const red: IAutoMovieColor = { r: 1, g: 0, b: 0, a: null, hex: null };

interface IBuilt {
  group: THREE.Group;
  owned: { dispose(): void }[];
  feeds: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
}

function build(graphic: IAutoMovieSurfaceGraphic, image: THREE.Texture, outline?: { x: number; z: number }[]): IBuilt {
  const owned: { dispose(): void }[] = [];
  const feeds: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  const result: ReturnType<typeof buildSurfaceGraphicKey> = buildSurfaceGraphicKey({
    graphic,
    path: "$input.graphic",
    width: 2,
    depth: 1,
    ...(outline === undefined ? {} : { outline }),
    image: (): THREE.Texture => image,
    font: (id: string): IAutoMovieFont => {
      throw new Error(`font ${id}`);
    },
    feed: (): THREE.Texture => image,
    feeds,
    owned,
  });
  assert.ok(result.success);
  return { group: result.value, owned, feeds };
}

function meshAt(group: THREE.Group, index: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial | THREE.MeshLambertMaterial> {
  const child: THREE.Object3D | undefined = group.children[index];
  assert.ok(child instanceof THREE.Mesh && (child.material instanceof THREE.MeshBasicMaterial || child.material instanceof THREE.MeshLambertMaterial));
  return child;
}

/** A 4 by 1 pixel image: aspect 4. */
const wide: THREE.DataTexture = new THREE.DataTexture(new Uint8Array(16), 4, 1);

function layer(fit: "contain" | "cover" | "stretch"): IAutoMovieSurfaceGraphicLayer {
  return { kind: "image", asset: "logo", fit, x: 0, y: 0, width: 0.5, height: 0.5 };
}

describe("buildSurfaceGraphicKey", (): void => {
  test("stacks the face and each layer by render order, then seals every colour-writing mesh", (): void => {
    const { group, owned } = build(
      { emission: { kind: "printed" }, background: null, layers: [{ kind: "rect", color: red, x: 0, y: 0, width: 1, height: 1 }, layer("stretch")] },
      wide,
    );
    assert.deepEqual(
      group.children.map((child: THREE.Object3D): number => child.renderOrder),
      [ORDER, ORDER + 1, ORDER + 2, ORDER + 3, ORDER + 3],
    );
    // A null background's face writes no colour, so it takes no seal.
    assert.equal(meshAt(group, 0).material.colorWrite, false);
    const [rectSeal, imageSeal] = [meshAt(group, 3), meshAt(group, 4)];
    for (const seal of [rectSeal, imageSeal])
      assert.deepEqual([seal.material.colorWrite, seal.material.depthWrite, seal.material.alphaTest], [false, true, 1 / 510]);
    assert.deepEqual([rectSeal.material.map, imageSeal.material.map, imageSeal.geometry], [null, wide, meshAt(group, 2).geometry]);
    // A printed layer is lit and receives shadow, but nothing in a graphic casts.
    assert.deepEqual([meshAt(group, 1).receiveShadow, meshAt(group, 1).castShadow], [true, false]);
    // Three geometries and materials, and two seal materials; the image stays the caller's.
    assert.equal(owned.length, 8);
    assert.equal(owned.includes(wide), false);
  });

  test("leaves valid graphics on a key with a missing font and invalid system text box", (): void => {
    const graphic: IAutoMovieSurfaceGraphic = {
      emission: { kind: "printed" },
      background: null,
      layers: [
        { kind: "text", font: "serif", text: "Hi", x: 0, y: 0, width: 0.5, height: 0.5, size: 0.125, color: red },
        { kind: "text", text: "No room", x: 0, y: 0, width: 0, height: 0.5, size: 0.125, color: red },
        { kind: "rect", color: red, x: 0, y: 0, width: 1, height: 1 },
      ],
    };
    const owned: { dispose(): void }[] = [];
    const result: ReturnType<typeof buildSurfaceGraphicKey> = buildSurfaceGraphicKey({
      graphic, path: "$input.graphic", width: 2, depth: 1,
      image: (): THREE.Texture => wide, feed: (): THREE.Texture => wide,
      font: (id: string): undefined => { assert.equal(id, "serif"); return undefined; },
      owned,
    });
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.graphic.layers[0].font", "$input.graphic.layers[1].width",
    ]);
    assert.deepEqual(result.value.children.map(({ renderOrder }) => renderOrder), [ORDER, ORDER + 3, ORDER + 4]);
    for (const resource of owned) resource.dispose();
  });

  test("fits a wider image inside its box by contain and crops it by cover", (): void => {
    const graphic = (fit: "contain" | "cover"): IAutoMovieSurfaceGraphic => ({ emission: { kind: "emissive", luminance: 100 }, background: red, layers: [layer(fit)] });
    // Box 1 by 0.5 m, aspect 2; the image's aspect 4 gives ratio 2.
    const contained: THREE.BufferGeometry = meshAt(build(graphic("contain"), wide).group, 1).geometry;
    // Height halves to 0.25, centred: top (0.125 - 0.5) m, bottom (0.375 - 0.5) m.
    assert.deepEqual(Array.from(contained.getAttribute("position").array), [-1, 0, -0.375, -1, 0, -0.125, 0, 0, -0.125, 0, 0, -0.375]);
    const covered: THREE.BufferGeometry = meshAt(build(graphic("cover"), wide).group, 1).geometry;
    assert.deepEqual(Array.from(covered.getAttribute("uv").array), [0.25, 0, 0.25, 1, 0.75, 1, 0.75, 0]);
    // A coloured background face writes colour and is sealed too.
    assert.equal(build(graphic("cover"), wide).group.children.length, 4);
  });

  test("shows a feed's picture bottom row last and seals its whole quad", (): void => {
    const { group, feeds } = build(
      { emission: { kind: "emissive", luminance: 1 }, background: null, layers: [{ kind: "feed", camera: "cam", pixels: 64, x: 0, y: 0, width: 1, height: 1 }] },
      wide,
    );
    assert.deepEqual(feeds, [group.children[1]]);
    assert.deepEqual(Array.from(meshAt(group, 1).geometry.getAttribute("uv").array), [0, 1, 0, 0, 1, 0, 1, 1]);
    assert.equal(meshAt(group, 2).material.map, null);
  });

  test("clips every mesh to the surface outline and owns the clipped geometry", (): void => {
    const { group, owned } = build(
      { emission: { kind: "printed" }, background: red, layers: [] },
      wide,
      [
        { x: -0.5, z: -0.5 },
        { x: 0.5, z: -0.5 },
        { x: 0.5, z: 0.5 },
        { x: -0.5, z: 0.5 },
      ],
    );
    const face: THREE.BufferGeometry = meshAt(group, 0).geometry;
    assert.equal(face.getIndex(), null);
    assert.ok(owned.includes(face));
    const position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = face.getAttribute("position");
    for (let i: number = 0; i < position.count; ++i) assert.ok(Math.abs(position.getX(i)) <= 0.5 && Math.abs(position.getZ(i)) <= 0.5);
  });
});
