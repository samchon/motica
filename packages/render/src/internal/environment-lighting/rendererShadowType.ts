import type { IAutoMovieSceneShadows } from "@automovie/interface";
import * as THREE from "three";

/** The renderer shadow map type that draws one scene shadow filter. */
export function rendererShadowType(
  type: IAutoMovieSceneShadows["type"],
): THREE.ShadowMapType {
  return type === "vsm" ? THREE.VSMShadowMap : THREE.PCFShadowMap;
}
