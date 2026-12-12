import * as THREE from "three";

import type { ISkinPose } from "./ISkinPose";
import type { ISkinPoseMesh } from "./ISkinPoseMesh";

/**
 * Open the CPU pose of a skinned mesh with nothing cached, so the first
 * query reads the skin, writes the joint table and poses every vertex.
 */
export function createSkinPose(mesh: ISkinPoseMesh): ISkinPose {
  return {
    mesh,
    posed: new Float32Array(0),
    extent: new THREE.Box3(),
    radius: 0,
    padding: 0,
    skin: null,
    restPosition: null,
    rest: new THREE.Sphere(),
    paletteMethod: null,
    paletteSkeleton: null,
    palettePending: true,
    palette: new Float64Array(0),
    stretch: null,
    stretchInverse: null,
    matrices: new Float64Array(0),
    posePosition: null,
    poseMorphs: [],
    poseMorphsRelative: false,
    enclosure: undefined,
    envelope: new THREE.Sphere(),
  };
}
