import { AutoMovieEngineRenderShadow } from "@automovie/engine";
import type {
  IAutoMovieLight,
  IAutoMovieSceneShadows,
} from "@automovie/interface";
import * as THREE from "three";

import { readShadowLightSource } from "./readShadowLightSource";

/**
 * Admit an actual scene's punctual shadow casters through the Engine profile.
 * Include hidden lights because their retained targets can participate in a
 * later sample. Runtime names, or native UUIDs when unnamed, identify this
 * scene projection; its light-array paths are not authored AST positions.
 * Area and ambient lights have no punctual shadow product. The caller
 * resolves effective renderer policy before any mutable pass state or GPU
 * allocation; null is a pass that draws no shadow map.
 */
export function assertSceneShadowProfile(
  scene: THREE.Scene,
  shadows: IAutoMovieSceneShadows | null,
): void {
  const lights: Pick<IAutoMovieLight, "id" | "type" | "castShadow">[] = [];
  scene.traverse((object: THREE.Object3D): void => {
    const light: Pick<IAutoMovieLight, "type" | "id" | "castShadow"> | null =
      readShadowLightSource(object.name || object.uuid, object);
    if (light !== null) lights.push(light);
  });
  const profile: ReturnType<
    typeof AutoMovieEngineRenderShadow.resolveAutoMovieShadowProfile
  > = AutoMovieEngineRenderShadow.resolveAutoMovieShadowProfile({
    lights,
    shadows,
  });
  if (!profile.success)
    throw new Error(
      "Unsupported shadow profile: " + JSON.stringify(profile.errors),
    );
}
