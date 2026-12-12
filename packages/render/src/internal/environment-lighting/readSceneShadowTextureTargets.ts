import { AutoMovieEngineRenderShadow } from "@automovie/engine";
import type {
  IAutoMovieRenderTextureTarget,
  IAutoMovieSceneShadows,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderShadowTextureHost } from "../../scene/IAutoMovieRenderShadowTextureHost";
import { readSceneRenderTarget } from "../material-textures/readSceneRenderTarget";
import { isDirectionalLight } from "../three-kinds/isDirectionalLight";
import { isPointLight } from "../three-kinds/isPointLight";
import { isSpotLight } from "../three-kinds/isSpotLight";
import type { IShadowTextureTargetRecord } from "./IShadowTextureTargetRecord";
import { guardShadowRetirement } from "./guardShadowRetirement";
import { matchesShadowTextureProfile } from "./matchesShadowTextureProfile";
import { planShadowTextureTarget } from "./planShadowTextureTarget";
import { readShadowLightSource } from "./readShadowLightSource";

/**
 * Describe retained light targets and required native shadow factory bounds.
 * Hidden and noncasting lights keep their actual retained map/blur rows. An
 * enabled caster whose next factory differs also supplies a distinct planned
 * row; this conservative phase union is neither an observed GLuint count nor
 * a claim that every retained and planned attachment is simultaneously live.
 * Supply the scene's effective policy before configuring its render pass, null
 * for a pass that draws no shadow map; omitted, the host's current shadow-map
 * state selects the native VSM or PCF allocator family. The Engine's shadow
 * profile remains the single policy owner.
 * Caller scope and light keys identify distinct retained light-owned slots;
 * include each scope once when assembling a context's renderTargets closure.
 */
export function readSceneShadowTextureTargets(
  scope: string,
  renderer: IAutoMovieRenderShadowTextureHost,
  lights: ReadonlyMap<string, THREE.Light>,
  effectiveShadows?: IAutoMovieSceneShadows | null,
): IAutoMovieRenderTextureTarget[] {
  guardShadowRetirement(undefined, renderer);
  const records: IShadowTextureTargetRecord[] = [...lights].flatMap(
    ([id, light]: [string, THREE.Light]): IShadowTextureTargetRecord[] => {
      const source: ReturnType<typeof readShadowLightSource> =
        readShadowLightSource(id, light);
      return source === null ? [] : [{ id, light, source }];
    },
  );
  const profile: ReturnType<
    typeof AutoMovieEngineRenderShadow.resolveAutoMovieShadowProfile
  > = AutoMovieEngineRenderShadow.resolveAutoMovieShadowProfile({
    lights: records.map(
      (
        record: IShadowTextureTargetRecord,
      ): NonNullable<ReturnType<typeof readShadowLightSource>> =>
        record.source,
    ),
    shadows:
      effectiveShadows === undefined
        ? {
            enabled: renderer.shadowMap.enabled,
            type:
              renderer.shadowMap.type === THREE.VSMShadowMap ? "vsm" : "pcf",
          }
        : effectiveShadows,
  });
  if (!profile.success)
    throw new Error(
      "Unsupported shadow profile: " + JSON.stringify(profile.errors),
    );
  const { enabled, type } = profile.value!;
  const rows: IAutoMovieRenderTextureTarget[] = [];
  for (const { id, light, source } of records) {
    // A recorded source is a point, directional or spot light, the lights
    // that own a shadow.
    if (
      !isDirectionalLight(light) &&
      !isSpotLight(light) &&
      !isPointLight(light)
    )
      continue;
    const shadow:
      | THREE.DirectionalLight["shadow"]
      | THREE.SpotLight["shadow"]
      | THREE.PointLight["shadow"] = light.shadow;
    const retained: Map<"map" | "blur", IAutoMovieRenderTextureTarget> =
      new Map<"map" | "blur", IAutoMovieRenderTextureTarget>();
    for (const [role, target] of [
      ["map", shadow.map],
      ["blur", shadow.mapPass],
    ] as const) {
      if (target === null) continue;
      const actual: IAutoMovieRenderTextureTarget | undefined = {
        ...readSceneRenderTarget(
          `shadow-target:${JSON.stringify([scope, id, role, "retained"])}`,
          target,
        ),
        shadow: { scope, light: id, role },
      };
      rows.push(actual);
      retained.set(role, actual);
    }
    if (!enabled || !source.castShadow) continue;
    for (const role of type === "vsm"
      ? (["map", "blur"] as const)
      : (["map"] as const)) {
      const planned: IAutoMovieRenderTextureTarget = planShadowTextureTarget(
        scope,
        id,
        shadow,
        source.type === "point",
        type,
        role,
        renderer.capabilities.maxTextureSize,
      );
      const actual: IAutoMovieRenderTextureTarget | undefined =
        retained.get(role);
      if (actual === undefined || !matchesShadowTextureProfile(actual, planned))
        rows.push(planned);
    }
  }
  return rows;
}
