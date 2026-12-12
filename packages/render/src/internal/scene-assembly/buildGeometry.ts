import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieGeometry,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";
import * as THREE from "three";

import { bindCollisionGeometry } from "../collision-inspection/bindCollisionGeometry";
import type { IMorphRegion } from "./IMorphRegion";
import type { IOwnedResource } from "./IOwnedResource";
import { constructOwnedSceneResources } from "./constructOwnedSceneResources";
import { readGeometryPhysicalVertices } from "./readGeometryPhysicalVertices";
import { writeOwnedGeometryPhysicalVertices } from "./writeOwnedGeometryPhysicalVertices";
import { writeTessellationGeometry } from "./writeTessellationGeometry";

/**
 * Build a `three.js` geometry from a automovie geometry node: tessellating a
 * parametric primitive or bicubic atlas through its engine owner, or uploading
 * raw mesh arrays. Finite partial atlas output remains drawable with its
 * processing diagnostics. Morph targets become relative `morphAttributes` named
 * after their targets, a sparse target scattered to one delta per vertex,
 * which a mesh constructed on the geometry lists in `morphTargetDictionary`. Its buffer object is owned before tessellation or
 * attribute initialization; an initialization refusal independently reports
 * disposal and its original cause rather than leaving an unreturned allocation
 * with no owner.
 */
export function buildGeometry(
  geometry: IAutoMovieGeometry,
): THREE.BufferGeometry {
  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(resource: Resource) => Resource,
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
      let mesh: IMorphRegion;
      if (geometry.type === "bicubic-atlas") {
        const realized: ReturnType<
          typeof AutoMovieEngineGeometry.realizeBicubicAtlas64
        > = AutoMovieEngineGeometry.realizeBicubicAtlas64(geometry);
        mesh = realized.mesh;
        geo.userData.automovieAtlasRealization = {
          complete: realized.complete,
          diagnostics: realized.diagnostics,
        };
      } else mesh = geometry.mesh;
      if (mesh.sourceVertices !== undefined)
        geo.userData.automovieSourceVertices = mesh.sourceVertices;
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
      if (mesh.skin !== null) {
        geo.setAttribute(
          "skinIndex",
          new THREE.Uint16BufferAttribute(mesh.skin.boneIndices, 4),
        );
        geo.setAttribute(
          "skinWeight",
          new THREE.Float32BufferAttribute(mesh.skin.weights, 4),
        );
      }
      if (mesh.targets !== undefined && mesh.targets.length !== 0) {
        // Relative deltas, glTF's model; Three adds them before skinning. Three
        // needs a normal delta per position delta once any target has normals,
        // so a target without them contributes zeros. Three reads one delta
        // per vertex, so a sparse target is scattered into a dense buffer.
        const targets: IAutoMovieMeshMorphTarget[] = mesh.targets;
        const length: number = mesh.positions.length;
        geo.morphTargetsRelative = true;
        geo.morphAttributes.position = targets.map(
          (target: IAutoMovieMeshMorphTarget): THREE.Float32BufferAttribute => {
            const attribute: THREE.Float32BufferAttribute = morphAttribute(
              target,
              target.positions,
              length,
            );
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
                  ? new THREE.Float32BufferAttribute(length, 3)
                  : morphAttribute(target, target.normals, length);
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
}

/** Write the target directly into its upload buffer, one triple per vertex. */
function morphAttribute(
  target: IAutoMovieMeshMorphTarget,
  deltas: number[],
  length: number,
): THREE.Float32BufferAttribute {
  const vertices: readonly number[] | null = target.indices ?? null;
  if (vertices === null) return new THREE.Float32BufferAttribute(deltas, 3);
  const attribute: THREE.Float32BufferAttribute =
    new THREE.Float32BufferAttribute(length, 3);
  vertices.forEach((v: number, k: number): void => {
    attribute.setXYZ(v, deltas[3 * k]!, deltas[3 * k + 1]!, deltas[3 * k + 2]!);
  });
  return attribute;
}
