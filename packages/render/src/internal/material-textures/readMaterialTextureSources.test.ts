import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineRenderTexture } from "@automovie/engine";
import type {
  AutoMovieBuiltinTexturePurpose,
  IAutoMovieRenderTextureSource,
} from "@automovie/interface";
import { AutoMovieRenderMaterial } from "../../index";
import type * as ThreeTypes from "three";

/**
 * Normal slots expose each Texture wrapper's upload-key metadata. The Engine
 * closure adjudicates source sharing, while reobserving a wrapper replaces its
 * previous state. Public object facts bound reachable storage but do not
 * measure native uploads.
 *
 * Scenarios:
 *
 * 1. Wrappers sharing a Source contribute one 64-byte extent until color spaces or
 *    samplers differ; restoring equal keys restores one extent.
 * 2. Reobservation updates the same wrapper's state and stable owner; an
 *    independent Source stays separate despite equal upload keys.
 * 3. Removed use retains context facts; explicit host-supplied release rows prune
 *    the wrapper rather than claiming an automatic native disposal observer.
 *
 */
test("lists a material's texture sources by slot", async (): Promise<void> => {
  const THREE: typeof ThreeTypes = await import("three");
  const original: ThreeTypes.DataTexture = new THREE.DataTexture(
    new Uint8Array(4 * 4 * 4),
    4,
    4,
  );
  const clone: ThreeTypes.DataTexture = original.clone();
  const independent: ThreeTypes.DataTexture = new THREE.DataTexture(
    new Uint8Array(4 * 4 * 4),
    4,
    4,
  );
  const geometry: ThreeTypes.BoxGeometry = new THREE.BoxGeometry();
  function makeMaterial(
    texture: InstanceType<typeof ThreeTypes.Texture>,
  ): ThreeTypes.MeshStandardMaterial {
    const material: ThreeTypes.MeshStandardMaterial =
      new THREE.MeshStandardMaterial({ normalMap: texture });
    material.userData.autoMovieOverlayFlatNormal = texture;
    return material;
  }
  const a: ThreeTypes.MeshStandardMaterial = makeMaterial(original);
  const b: ThreeTypes.MeshStandardMaterial = makeMaterial(clone);
  const c: ThreeTypes.MeshStandardMaterial = makeMaterial(independent);
  const scene: ThreeTypes.Scene<ThreeTypes.Object3DEventMap> =
    new THREE.Scene();
  const meshA: ThreeTypes.Mesh<
    ThreeTypes.BoxGeometry,
    ThreeTypes.MeshStandardMaterial,
    ThreeTypes.Object3DEventMap
  > = new THREE.Mesh(geometry, a);
  const meshB: ThreeTypes.Mesh<
    ThreeTypes.BoxGeometry,
    ThreeTypes.MeshStandardMaterial,
    ThreeTypes.Object3DEventMap
  > = new THREE.Mesh(geometry, b);
  const meshC: ThreeTypes.Mesh<
    ThreeTypes.BoxGeometry,
    ThreeTypes.MeshStandardMaterial,
    ThreeTypes.Object3DEventMap
  > = new THREE.Mesh(geometry, c);
  scene.add(meshA, meshB);
  function read(
    retained: ReturnType<
      typeof AutoMovieRenderMaterial.readMaterialTextureSources
    > = [],
  ): {
    owner: string;
    texture: Omit<IAutoMovieRenderTextureSource, "asset">;
    purpose?: AutoMovieBuiltinTexturePurpose;
    residents?: readonly string[];
  }[] {
    return AutoMovieRenderMaterial.readMaterialTextureSources({
      scope: "shot",
      scene,
      renderer: { extensions: { has: (): boolean => false } },
      retained,
    });
  }
  function cost(
    rows: ReturnType<typeof AutoMovieRenderMaterial.readMaterialTextureSources>,
  ): ReturnType<
    typeof AutoMovieEngineRenderTexture.measureAutoMovieRenderTextureClosure
  >["value"] {
    const measured: ReturnType<typeof AutoMovieEngineRenderTexture.measureAutoMovieRenderTextureClosure> =
      AutoMovieEngineRenderTexture.measureAutoMovieRenderTextureClosure({
      materials: [],
      sources: [],
      environment: null,
      residency: {
        owner: "shot",
        residents: [],
        dfgRetained: false,
        pmremRetained: null,
        runtimeTextures: rows,
      },
    });
    assert.ok(measured.success);
    return measured.value;
  }
  function bytes(
    rows: ReturnType<typeof AutoMovieRenderMaterial.readMaterialTextureSources>,
  ): (number | null)[] {
    return cost(rows).map(
      (
        row: ReturnType<
          typeof AutoMovieEngineRenderTexture.measureAutoMovieRenderTextureClosure
        >["value"][number],
      ): number | null => row.bytes,
    );
  }
  assert.ok(original.source === clone.source && original !== clone,
  );
  let rows: {
    owner: string;
    texture: Omit<IAutoMovieRenderTextureSource, "asset">;
    purpose?: AutoMovieBuiltinTexturePurpose;
    residents?: readonly string[];
  }[] = read();
  assert.deepEqual(rows.length,
    2,
  );
  assert.deepEqual(bytes(rows),
    [4 * 4 * 4],
  );
  const stableOwners: string[] = rows.map(
    (row: {
      owner: string;
      texture: Omit<IAutoMovieRenderTextureSource, "asset">;
      purpose?: AutoMovieBuiltinTexturePurpose;
      residents?: readonly string[];
    }): string => row.owner,
  );
  clone.colorSpace = THREE.SRGBColorSpace;
  rows = read(rows);
  assert.deepEqual(bytes(rows),
    [64, 64],
  );
  assert.deepEqual(rows.map(
      (row: {
        owner: string;
        texture: Omit<IAutoMovieRenderTextureSource, "asset">;
        purpose?: AutoMovieBuiltinTexturePurpose;
        residents?: readonly string[];
      }): string => row.owner,
    ),
    stableOwners,
  );
  clone.colorSpace = THREE.NoColorSpace;
  clone.wrapS = THREE.RepeatWrapping;
  rows = read(rows);
  assert.deepEqual(bytes(rows),
    [64, 64],
  );
  clone.wrapS = THREE.ClampToEdgeWrapping;
  rows = read(rows);
  assert.deepEqual(bytes(rows), [64]);
  scene.remove(meshA);
  rows = read(rows);
  assert.deepEqual(rows.map(
      (row: {
        owner: string;
        texture: Omit<IAutoMovieRenderTextureSource, "asset">;
        purpose?: AutoMovieBuiltinTexturePurpose;
        residents?: readonly string[];
      }): readonly string[] | undefined => row.residents,
    ),
    [[], ["shot"]],
  );
  original.dispose();
  rows = read(
    rows.filter(
      (row: {
        owner: string;
        texture: Omit<IAutoMovieRenderTextureSource, "asset">;
        purpose?: AutoMovieBuiltinTexturePurpose;
        residents?: readonly string[];
      }): boolean => row.owner !== stableOwners[0],
    ),
  );
  clone.colorSpace = THREE.LinearSRGBColorSpace;
  rows = read(rows);
  assert.deepEqual([rows.length, bytes(rows)],
    [1, [64]],
  );
  scene.add(meshC);
  rows = read(rows);
  assert.deepEqual(bytes(rows),
    [64, 64],
  );
  scene.clear();
  clone.dispose();
  independent.dispose();
  assert.deepEqual(cost(read()),
    [],
  );
  geometry.dispose();
  a.dispose();
  b.dispose();
  c.dispose();
});
