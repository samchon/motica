import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieGeometry,
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshSkin,
  IAutoMovieResult,
} from "@automovie/interface";
import * as THREE from "three";

import { bindCollisionGeometry } from "../collision-inspection/bindCollisionGeometry";
import type { IOwnedResource } from "./IOwnedResource";
import { constructOwnedSceneResources } from "./constructOwnedSceneResources";
import { readGeometryPhysicalVertices } from "./readGeometryPhysicalVertices";
import { writeOwnedGeometryPhysicalVertices } from "./writeOwnedGeometryPhysicalVertices";
import { writeTessellationGeometry } from "./writeTessellationGeometry";

/**
 * Build a `three.js` geometry from a automovie geometry node: tessellating a
 * parametric primitive or bicubic atlas through its engine owner, or uploading
 * raw mesh arrays. Finite partial atlas output remains drawable with its
 * processing diagnostics. A skin's or part skin's influences become the
 * `skinIndex` and `skinWeight` attributes. Morph targets become relative
 * `morphAttributes` named after their targets, which a mesh constructed on the
 * geometry lists in `morphTargetDictionary`. Its buffer object is owned before
 * tessellation or attribute initialization; an initialization refusal
 * independently reports disposal and its original cause rather than leaving an
 * unreturned allocation with no owner.
 */
export function buildGeometry(
  geometry: IAutoMovieGeometry,
): IAutoMovieResult<THREE.BufferGeometry, IAutoMovieGeometryError, THREE.BufferGeometry | null> {
  const atlas: ReturnType<typeof AutoMovieEngineGeometry.realizeBicubicAtlas64> | undefined =
    geometry.type === "bicubic-atlas" ? AutoMovieEngineGeometry.realizeBicubicAtlas64(geometry) : undefined;
  if (atlas !== undefined && !atlas.success && atlas.value === null)
    return { ...atlas, value: null };
  const built: THREE.BufferGeometry = constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(
        resource: Resource,
      ) => Resource,
    ): THREE.BufferGeometry<
      THREE.NormalBufferAttributes,
      THREE.BufferGeometryEventMap
    > => {
      const geo: THREE.BufferGeometry<
        THREE.NormalBufferAttributes,
        THREE.BufferGeometryEventMap
      > = own(new THREE.BufferGeometry());
      if (geometry.type === "primitive") {
        writeTessellationGeometry(
          geo,
          AutoMovieEngineGeometry.tessellate(geometry.shape),
        );
        bindCollisionGeometry(geo);
        return geo;
      }
      let mesh: IAutoMovieMesh;
      if (geometry.type === "bicubic-atlas") {
        const realized: NonNullable<NonNullable<typeof atlas>["value"]> = atlas!.value!;
        mesh = realized.mesh;
        geo.userData.automovieAtlasRealization = {
          complete: realized.complete,
          diagnostics: realized.diagnostics,
        };
      } else mesh = geometry.mesh;
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(mesh.positions, 3),
      );
      if (mesh.normals !== null)
        geo.setAttribute(
          "normal",
          new THREE.Float32BufferAttribute(mesh.normals, 3),
        );
      // One UV set, deliberately. `three.js` reads a map's `channel` to pick
      // between `uv`, `uv1`, `uv2` and `uv3`, and the artifact admits `texCoord` 0
      // alone (`validateModel`), so a mirrored `uv1` would be a second copy of the
      // same buffer that no material could ever address.
      if (mesh.uvs !== null)
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(mesh.uvs, 2));
      if (mesh.colors !== undefined)
        geo.setAttribute(
          "color",
          new THREE.Float32BufferAttribute(mesh.colors, 3),
        );
      if (mesh.reliefWeights !== undefined)
        geo.setAttribute(
          "reliefWeight",
          new THREE.Float32BufferAttribute(mesh.reliefWeights, 1),
        );
      if (mesh.indices !== null) geo.setIndex(mesh.indices);
      // A mesh binds through one skin or the other, never both.
      const influences:
        | Pick<IAutoMovieMeshSkin, "boneIndices" | "weights">
        | null = mesh.skin ?? mesh.partSkin ?? null;
      if (influences !== null) {
        geo.setAttribute(
          "skinIndex",
          new THREE.Uint16BufferAttribute(influences.boneIndices, 4),
        );
        geo.setAttribute(
          "skinWeight",
          new THREE.Float32BufferAttribute(influences.weights, 4),
        );
      }
      if (mesh.targets !== undefined && mesh.targets.length !== 0) {
        // Relative deltas, glTF's model; Three adds them before skinning. Three
        // needs a normal delta per position delta once any target has normals,
        // so a target without them contributes zeros.
        const targets: IAutoMovieMeshMorphTarget[] = mesh.targets;
        geo.morphTargetsRelative = true;
        geo.morphAttributes.position = targets.map(
          (target: IAutoMovieMeshMorphTarget): THREE.Float32BufferAttribute => {
            const attribute: THREE.Float32BufferAttribute =
              new THREE.Float32BufferAttribute(target.positions, 3);
            attribute.name = target.name;
            return attribute;
          },
        );
        if (
          targets.some(
            (target: IAutoMovieMeshMorphTarget): boolean =>
              target.normals !== null,
          )
        )
          geo.morphAttributes.normal = targets.map(
            (
              target: IAutoMovieMeshMorphTarget,
            ): THREE.Float32BufferAttribute => {
              const attribute: THREE.Float32BufferAttribute =
                target.normals === null
                  ? new THREE.Float32BufferAttribute(target.positions.length, 3)
                  : new THREE.Float32BufferAttribute(target.normals, 3);
              attribute.name = target.name;
              return attribute;
            },
          );
      }
      if (mesh.normals === null) geo.computeVertexNormals();
      writeOwnedGeometryPhysicalVertices(geo, mesh.physicalVertices);
      readGeometryPhysicalVertices(geo);
      bindCollisionGeometry(geo);
      return geo;
    },
  );
  return atlas === undefined ? { success: true, value: built } : { ...atlas, value: built };
}
