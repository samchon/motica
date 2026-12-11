import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieLoftViewFullSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import type { IHumanF1NativeRootLevelField } from "./IHumanF1NativeRootLevelField";
import { humanF1NativeRootLevelRadius } from "./humanF1NativeRootLevelRadius";

/*
 * A qualified elliptic-radius cut on the actual parent source, in its original
 * chart branch.
 */
/**
 * Prepare original reference levels and actual radial derivatives once per
 * original root.
 */
export function readOriginalHumanF1RootLevels(
  input: Pick<IAutoMovieHumanF1NativeRoot.IOriginal, "basis" | "metric" | "loop" | "count">,
  reader: Pick<IAutoMovieLoftViewFullSource.IReader, "jet">,
  charts: readonly (readonly [number, number])[],
  points: readonly AutoMovieVector3Tuple[],
): IAutoMovieHumanF1NativeRoot.ILevelOriginal {
  const metric: IAutoMovieHumanF1NativeRoot.IOriginalMetric = input.metric;
  const field: IHumanF1NativeRootLevelField = humanF1NativeRootLevelRadius(
    input.basis,
    metric.depth,
    metric.breadth,
  );
  const levels: number[] = points.map(field.value);
  const derivatives: IAutoMovieHumanF1NativeRoot.ILevelOriginal["derivatives"] =
    charts.map((at: readonly [number, number], k: number): IAutoMovieHumanF1NativeRoot.ILevelOriginal["derivatives"][number] => {
      const sampled: ReturnType<typeof reader.jet> = reader.jet(at[0], at[1]);
      if (!sampled.success) return sampled;
      const jet: IAutoMovieSolidSurface.IJet = sampled.value;
      const c: number = (2 * Math.PI * k) / input.count;
      const ray: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(
          jet.u,
          input.loop.semi.stationMetres * 1000 * Math.cos(c),
        ),
        AutoMovieEngineSolidVector.scale(
          jet.v,
          input.loop.sense * input.loop.semi.phaseRadians * Math.sin(c),
        ),
      );
      return {
        ...sampled,
        value: AutoMovieEngineSolidVector.dot(field.gradient(points[k]!), ray),
      };
    });
  return { metric, levels, derivatives };
}
