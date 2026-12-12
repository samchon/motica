import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieLoftViewRead,
  IAutoMovieNativeCoordinate,
} from "@automovie/interface";

import { locateNativeCoordinate } from "./locateNativeCoordinate";

describe("locateNativeCoordinate", () => {
  test("locates closed-form ellipse coordinates in both halves across authored scales", (): void => {
    const components: (0 | 1)[] = [0, 1];
    const halves: (1 | -1)[] = [1, -1];

    for (const scale of [0.001, 1, 1000]) {
      const a: number = 3 * scale;
      const b: number = 2 * scale;
      const values: IAutoMovieLoftViewRead.IValues = {
        extents: [a, b, a, b],
        shoulders: [
          Math.SQRT2 - 1,
          Math.SQRT2 - 1,
          Math.SQRT2 - 1,
          Math.SQRT2 - 1,
        ],
      };
      const limit: number = 1e-10 * Math.max(1, scale);

      for (const component of components)
        for (const half of halves)
          for (const share of [-1, -0.93, -0.5, 0, 0.31, 0.87, 1]) {
            const label: string = `${scale}/${component}/${half}/${share}`;
            const target: number = share * (component === 0 ? a : b);
            const sampled =
              locateNativeCoordinate(
                values,
                component,
                half,
                target,
              );
            assert(sampled.success, label);
            const result: IAutoMovieNativeCoordinate.IResult = sampled.value;
            const other: number =
              half * (component === 0 ? b : a) * Math.sqrt(1 - share * share);
            const expected: number[] =
              component === 0 ? [target, other] : [other, target];
            const radius: number = Math.hypot(...result.point);
            assert(
              result.point.every((v: number, i: number): boolean =>
                nclose(v, expected[i]!, limit),
              ),
              `${label} point`,
            );
            assert(
              nclose(result.point[component] - target, result.residual, limit),
              `${label} residual`,
            );
            assert(
              Math.hypot(
                result.point[0] - radius * Math.cos(result.phase),
                result.point[1] - radius * Math.sin(result.phase),
              ) <= limit,
              `${label} phase`,
            );
            assert(
              share === -1 || share === 1
                ? result.iterations === 0
                : result.iterations >= 0 && result.iterations <= 64,
              `${label} iterations`,
            );
          }

      for (const target of [b * (1 + 1e-6), -b * (1 + 1e-6)]) {
        const refused = locateNativeCoordinate(values, 1, 1, target);
        assert(!refused.success, `${scale} target ${target}`);
        assert(refused.value !== null);
        assert(nclose(refused.value.point[1], Math.sign(target) * b, limit));
        assert.equal(refused.errors[0]?.path, "$input.target");
      }
    }
  });

  test("refuses collapsed extents and preserves an authored coordinate getter error", (): void => {
    const values: IAutoMovieLoftViewRead.IValues = {
      extents: [1, 1, 1, 1],
      shoulders: [0.4, 0.4, 0.4, 0.4],
    };
    const refused = locateNativeCoordinate({ ...values, extents: [0, 0, 0, 0] }, 1, 1, 0);
    assert(!refused.success, "collapsed");
    assert.equal(refused.value, null);

    const marker: Error = new Error("original coordinate datum");
    const extents: number[] = [1, 1, 1, 1];
    Object.defineProperty(extents, 1, {
      get: (): never => {
        throw marker;
      },
    });
    let caught: unknown = null;
    try {
      locateNativeCoordinate({ ...values, extents }, 1, 1, 0);
    } catch (error: unknown) {
      caught = error;
    }
    assert(caught === marker, "getter exception kept");
  });
});
