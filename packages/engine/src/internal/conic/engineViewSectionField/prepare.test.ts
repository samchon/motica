import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConicFieldJet,
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { ConstructionConicFieldOracle } from "../../test/engine/construction/ConstructionConicFieldOracle";
import { curvatures } from "../engineConicPreparation/curvatures";
import { geometry } from "../engineConicPreparation/geometry";
import { AD } from "../engineConicFieldJet/AD";
import { fromStation } from "../engineConicFieldJet/fromStation";
import { primal } from "../engineViewConic/primal";
import { prepare } from "./prepare";
import { read } from "./read";

type Scalar = IAutoMovieViewSectionField.IStationJet;

describe("prepared section field", () => {
  const scales: readonly number[] = [0.001, 1, 1000];
  const shapes: readonly boolean[] = [true, false];

  test("equals the generic conic composition in every number", (): void => {
    for (const scale of scales)
      for (const ellipse of shapes) {
        const { e, r } = inputs(scale, ellipse);
        const at: IAutoMovieViewSectionField.IPrepared = made(e, r);
        const ee: IAutoMovieConicFieldJet.IJet[] = e.map(fromStation);
        const rr: IAutoMovieConicFieldJet.IJet[] = r.map(fromStation);
        const expected: IAutoMovieViewConic.ICurve<IAutoMovieConicFieldJet.IJet> = geometry(
          AD,
          ee,
          rr,
          curvatures(AD, ee, rr),
        );
        assert.deepEqual(at.source, expected, `scale ${scale} ellipse ${ellipse}`);
        assert.deepEqual(at.geometry, primal(AD, expected));
      }
  });

  test("keeps an active G2 end on the asymmetric section", (): void => {
    const { e, r } = inputs(1, false);
    assert.ok(
      made(e, r).source.quarters.some(
        (quarter: IAutoMovieViewConic.IQuarter<IAutoMovieConicFieldJet.IJet>): boolean =>
          quarter.start !== null || quarter.end !== null,
      ),
    );
  });

  test("reads the implicit ellipse at every scale and wrapped angle", (): void => {
    const angles: readonly number[] = [0, 0.13, Math.PI / 4, Math.PI / 2, -0.17, 2 * Math.PI + 0.13];
    for (const scale of scales)
      for (const ellipse of shapes) {
        const { e, r } = inputs(scale, ellipse);
        const at: IAutoMovieViewSectionField.IPrepared = made(e, r);
        for (const phi of angles) {
          const value: IAutoMovieViewSectionField.IRead = read(at, phi);
          if (!value.success) assert.fail(`scale ${scale} ellipse ${ellipse} read ${phi}: ${value.errors[0]?.reason}`);
          if (!ellipse) continue;
          // The implicit ellipse is the independent radius and its 2-jet.
          const target: readonly number[] = ConstructionConicFieldOracle.ellipse(e[0]!, e[1]!, phi);
          value.value.forEach((entry: number, i: number): void => {
            const tolerance: number = 1e-7 * scale + 256 * Number.EPSILON * Math.abs(target[i]!);
            assert.ok(
              nclose(entry, target[i]!, tolerance),
              `scale ${scale} angle ${phi} component ${i}: ${entry} vs ${target[i]}`,
            );
          });
        }
      }
  });

  test("shares no record between preparations and refuses a changed copy", (): void => {
    for (const ellipse of shapes) {
      const { e, r } = inputs(1, ellipse);
      const at: IAutoMovieViewSectionField.IPrepared = made(e, r);
      const again: IAutoMovieViewSectionField.IPrepared = made(e, r);
      assert.notEqual(again.source, at.source);
      assert.notEqual(again.source.quarters[0], at.source.quarters[0]);
      const copy: IAutoMovieViewSectionField.IPrepared = structuredClone(at);
      copy.geometry.quarters[0]!.extents = [99, 99];
      assert.equal(read(copy, 0).success, false);
      assert.deepEqual(at, again);
    }
  });

  test("refuses malformed stations, closed shoulders and unrepresentable curvature", (): void => {
    const { e, r } = inputs(1, true);
    for (const bad of [[], [[0, 0, 0] as Scalar, ...e.slice(1)]]) assert.equal(prepare(bad, r).success, false);
    for (const value of [0, 1])
      assert.equal(prepare(e, r.map((): Scalar => [value, 0, 0])).success, false, `shoulder ${value}`);
    const huge: Scalar[] = [1e308, 1e-308, 1e308, 1e-308].map((value: number): Scalar => [value, 0, 0]);
    assert.equal(prepare(huge, r).success, false);
  });
});

/**
 * Extents (3, 2, 3, 2) with shoulders sqrt 2 - 1 are an exact ellipse; extents
 * (3, 2, 4, 1) with uneven shoulders have active G2 ends. Each extent v has
 * derivatives v / 5 and -v / 7.
 */
function inputs(scale: number, ellipse: boolean): { e: Scalar[]; r: Scalar[] } {
  return {
    e: (ellipse ? [3, 2, 3, 2] : [3, 2, 4, 1]).map(
      (value: number): Scalar => [scale * value, (scale * value) / 5, (-scale * value) / 7],
    ),
    r: (ellipse ? [Math.SQRT2 - 1, Math.SQRT2 - 1, Math.SQRT2 - 1, Math.SQRT2 - 1] : [0.2, 0.4, 0.6, 0.3]).map(
      (value: number): Scalar => [value, ellipse ? 0 : 0.01, ellipse ? 0 : -0.02],
    ),
  };
}

function made(e: readonly Scalar[], r: readonly Scalar[]): IAutoMovieViewSectionField.IPrepared {
  const result = prepare(e, r);
  if (!result.success) assert.fail(result.errors[0]?.reason);
  return result.value;
}
