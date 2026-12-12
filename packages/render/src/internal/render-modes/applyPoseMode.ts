import type { AutoMovieInspectionPosePreset } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModeHandle } from "../../scene/IAutoMovieRenderModeHandle";
import { collectSceneMeshes } from "../scene-assembly/collectSceneMeshes";
import { isBone } from "../three-kinds/isBone";
import { isLine } from "../three-kinds/isLine";
import type { IBoneLink } from "./IBoneLink";
import type { IHiddenMesh } from "./IHiddenMesh";
import { POSE_OVERLAY_NAME } from "./POSE_OVERLAY_NAME";
import type { RenderModeMesh } from "./RenderModeMesh";
import { guardRenderModeRetirement } from "./guardRenderModeRetirement";
import { restoreRenderModeState } from "./restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "./restoreSceneRenderModeOnce";

/**
 * Hide meshes over black; with `bone-segments` draw actual bone-to-child-bone
 * segments, with `coco18` leave the keypoints to the inspection hosts' draw.
 *
 * Segments are written in world metres from the real scene Bone hierarchy at
 * application, and again by the handle's `update()`, so an override kept across
 * frames follows the pose. The links are the ones the scene holds at
 * application: a bone attached or detached afterwards is not followed.
 * Anonymous instanced members without Bone objects have no pose overlay.
 * Returned restore retires line geometry/material and restores exact prior mesh
 * visibility. Active or failed scene retirement refuses before setup; failed
 * restore keeps its overlay resources, prior visibility and original cause
 * reachable.
 */
export function applyPoseMode(
  scene: THREE.Scene,
  preset: AutoMovieInspectionPosePreset = "bone-segments",
): IAutoMovieRenderModeHandle {
  guardRenderModeRetirement(scene);
  const background:
    | THREE.Color
    | THREE.Texture<unknown, THREE.TextureEventMap>
    | null = scene.background;
  scene.background = new THREE.Color(0x000000);
  const hidden: IHiddenMesh[] = collectSceneMeshes(scene).map(
    (mesh: RenderModeMesh): IHiddenMesh => {
      const visible: boolean = mesh.visible;
      mesh.visible = false;
      return { mesh, visible };
    },
  );

  if (preset === "coco18")
    return {
      mode: "pose",
      semantic: null,
      restore: restoreSceneRenderModeOnce((): void => {
        guardRenderModeRetirement(scene, {
          run: (): void => {
            restoreRenderModeState([
              ...hidden.map(
                ({ mesh, visible }: IHiddenMesh): (() => void) =>
                  (): void => {
                    mesh.visible = visible;
                  },
              ),
              (): void => {
                scene.background = background;
              },
            ]);
          },
        });
      }),
    };

  const overlay: THREE.Group<THREE.Object3DEventMap> = new THREE.Group();
  overlay.name = POSE_OVERLAY_NAME;
  const material: THREE.LineBasicMaterial = new THREE.LineBasicMaterial({
    color: 0xffffff,
  });
  // One two-point segment per bone that has a bone parent, remembered with its two ends.
  const links: IBoneLink[] = [];
  scene.traverse((object: THREE.Object3D<THREE.Object3DEventMap>): void => {
    if (!isBone(object)) return;
    const bone: THREE.Bone = object;
    const parent: THREE.Object3D | null = bone.parent;
    if (parent === null || !isBone(parent)) return;
    const position: THREE.BufferAttribute = new THREE.BufferAttribute(
      new Float32Array(6),
      3,
    );
    const geometry: THREE.BufferGeometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", position);
    links.push({ parent, bone, geometry, position });
    overlay.add(new THREE.Line(geometry, material));
  });

  // Write every segment from the bones' world positions as they stand now.
  const end: THREE.Vector3 = new THREE.Vector3();
  function place(): void {
    scene.updateWorldMatrix(true, true);
    for (const link of links) {
      end.setFromMatrixPosition(link.parent.matrixWorld);
      link.position.setXYZ(0, end.x, end.y, end.z);
      end.setFromMatrixPosition(link.bone.matrixWorld);
      link.position.setXYZ(1, end.x, end.y, end.z);
      link.position.needsUpdate = true;
      // The renderer culls a line by this sphere, so it moves with the segment.
      link.geometry.computeBoundingSphere();
    }
  }
  place();
  scene.add(overlay);

  return {
    mode: "pose",
    semantic: null,
    update: place,
    restore: restoreSceneRenderModeOnce((): void => {
      guardRenderModeRetirement(scene, {
        run: (): void => {
          restoreRenderModeState([
            (): void => {
              scene.remove(overlay);
            },
            ...overlay.children.map(
              (child: THREE.Object3D): (() => void) =>
                (): void => {
                  if (isLine(child)) child.geometry.dispose();
                },
            ),
            (): void => {
              material.dispose();
            },
            ...hidden.map(
              ({ mesh, visible }: IHiddenMesh): (() => void) =>
                (): void => {
                  mesh.visible = visible;
                },
            ),
            (): void => {
              scene.background = background;
            },
          ]);
        },
      });
    }),
  };
}
