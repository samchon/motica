import type {
  IAutoMovieLight,
  IAutoMovieResolveShadowProfile,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { toValidation } from "../validation-shared/toValidation";

export function resolveShadowProfile(
  props: IAutoMovieResolveShadowProfile.IProps,
): IAutoMovieResolveShadowProfile.IResult {
  // A pass with no shadow policy draws no shadow map.
  const enabled: boolean = props.shadows?.enabled ?? false;
  const type: "pcf" | "vsm" = props.shadows?.type ?? "pcf";
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  if (enabled && type === "vsm")
    props.lights.forEach(
      (
        light: Pick<IAutoMovieLight, "id" | "type" | "castShadow">,
        index: number,
      ): void => {
        if (light?.type === "point" && light.castShadow === true)
          out.push(
            "type",
            `$input.lights[${index}].castShadow`,
            `Point light "${light.id}" cannot cast a VSM shadow in the supported WebGL profile; use PCF or disable its shadow.`,
            light.castShadow,
          );
      },
    );
  return toValidation(out.items, (): IAutoMovieResolveShadowProfile.IProfile => ({
    enabled,
    type,
    casters: props.lights
      .filter(
        (light: Pick<IAutoMovieLight, "id" | "type" | "castShadow">): boolean =>
          enabled && light?.type !== "area" && light?.castShadow === true,
      )
      .map(
        (
          light: Pick<IAutoMovieLight, "id" | "type" | "castShadow">,
        ): { light: string; depthFaces: number; filterDraws: number } => ({
          light: light.id,
          depthFaces: light.type === "point" ? 6 : 1,
          filterDraws: type === "vsm" ? 2 : 0,
        }),
      ),
  }));
}
