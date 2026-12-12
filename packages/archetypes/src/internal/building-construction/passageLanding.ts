import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { PassageEndpoint } from "./PassageEndpoint";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Center on a physical opening's admitted clear section or use the ordinary
 * anchor.
 */
export function passageLanding(
  context: IAutoMovieEnvironmentModule.IContext,
  endpoint: PassageEndpoint,
  width: number,
  height: number | undefined,
): IAutoMovieResult<IAutoMovieTransform, IAutoMovieError, null> {
  if (typeof endpoint === "string") return context.anchor(endpoint);
  const id: string = endpoint.opening;
  const left = context.anchor(`${id}/clear/left`);
  const right = context.anchor(`${id}/clear/right`);
  const head = context.anchor(`${id}/clear/head`);
  const results = [left, right, head];
  const warnings = [...new Set(results.flatMap((result) => result.warnings ?? []))];
  if (!left.success || !right.success || !head.success)
    return {
      success: false,
      value: null,
      errors: [...new Set(results.flatMap((result) => result.success ? [] : result.errors))],
      warnings,
    };
  const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    right.value.translation,
    left.value.translation,
  );
  const widthAtOpening: number = Math.hypot(span.x, span.z);
  const heightAtOpening: number = head.value.translation.y - left.value.translation.y;
  const wide: boolean = width > widthAtOpening + 1e-9;
  if (wide || (height !== undefined && height > heightAtOpening + 1e-9))
    return {
      ...refuseArchetypeOperation({
        kind: "site",
        archetype: context.id,
        axis: wide ? "width" : "clearHeight",
        value: wide ? width : height,
        feasible: { kind: "range", minimum: 0, maximum: wide ? widthAtOpening : heightAtOpening, unit: "m" },
        reason: `passage "${context.id}" does not fit the clear section of opening "${id}"`,
        fix: "Reduce the required passage size or choose a larger opening.",
      }),
      warnings,
    };
  const value: IAutoMovieTransform = {
    ...left.value,
    translation: AutoMovieEngineVector3.add(
      left.value.translation,
      AutoMovieEngineVector3.scale(span, 0.5),
    ),
  };
  return { success: true, value, warnings };
}
