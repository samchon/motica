import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartBoundary } from "./createRecoveryChartBoundary";

describe("createRecoveryChartBoundary", (): void => {
  const policy = { toleranceMm: 0.01, maxSpans: 16, cornerDegrees: 45 };
  const straight: AutoMovieVector3Tuple[] = [[0, 0, 0], [1, 0, 0], [3, 0, 0]];

  test("fits one canonical boundary shared by a path and its reverse", (): void => {
    const owner = createRecoveryChartBoundary(policy);
    const forward = requireRecoveryValue(owner.get(["a", "b", "c"], straight));
    const backward = requireRecoveryValue(owner.get(["c", "b", "a"], [...straight].reverse()));
    assert.equal(owner.size(), 1);
    assert.equal(forward.id, backward.id);
    assert.notEqual(forward.reversed, backward.reversed);
    // A straight polyline with chord parameterization keeps its chord-length fractions.
    assert.deepEqual(forward.reversed ? [...forward.parameters].reverse().map((p: number): number => 1 - p) : forward.parameters, [0, 1 / 3, 1]);
    assert.deepEqual(forward.corners, [backward.corners[1], backward.corners[0]]);
    // Every control of a straight fit stays on the x axis.
    for (const span of forward.canonicalCurve.spans) for (const point of span) assert.deepEqual([point[1], point[2]], [0, 0]);
  });

  test("splits the fit at a turn sharper than the corner threshold", (): void => {
    const owner = createRecoveryChartBoundary(policy);
    const bent = requireRecoveryValue(owner.get(["p", "q", "r"], [[0, 0, 0], [2, 0, 0], [2, 2, 0]]));
    // The right-angle corner at (2,0,0) must end a span exactly.
    assert.ok(bent.fit.curve.spans.length >= 2);
    assert.ok(bent.fit.curve.spans.some((span): boolean => span[3].every((x: number, k: number): boolean => x === [2, 0, 0][k])));
  });

  test("refuses conflicting observations of one identity, collapsed edges and an invalid corner policy", (): void => {
    const owner = createRecoveryChartBoundary(policy);
    requireRecoveryValue(owner.get(["a", "b", "c"], straight));
    const cases: [Parameters<typeof owner.get>, RegExp][] = [
      [[["a", "b", "c"], [[0, 0, 0], [1, 0, 0], [4, 0, 0]]], /conflicting physical observations/u],
      [[["x", "y", "z"], [[5, 0, 0], [5, 0, 0], [6, 0, 0]]], /collapsed or unrepresentable/u],
      [[["x"], [[5, 0, 0]]], /complete private boundary word/u],
    ];
    for (const [args, reason] of cases) {
      const result = owner.get(...args);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, reason);
      assert.equal(owner.size(), 1);
    }
    assert.throws(() => createRecoveryChartBoundary({ ...policy, cornerDegrees: 0 }), /strictly between zero and 180/u);
  });

  test("scales trie lookup and reversed deduplication linearly across N=8 vs N=64 boundaries without rescanning (#4834)", (): void => {
    function runLookupWork(count: number): { readonly registerReads: number; readonly hitReads: number; readonly size: number } {
      const owner = createRecoveryChartBoundary(policy);
      let reads: number = 0;
      const countedWord = (tokens: readonly string[]): readonly string[] =>
        new Proxy(tokens, {
          get(target, prop, receiver): unknown {
            if (typeof prop === "string" && /^\d+$/.test(prop)) ++reads;
            return Reflect.get(target, prop, receiver);
          },
        });
      const words: readonly (readonly string[])[] = Array.from(
        { length: count },
        (_, i: number): readonly string[] => [`u${i}`, `m${i}`, `v${i}`],
      );
      const pts: readonly (readonly AutoMovieVector3Tuple[])[] = Array.from(
        { length: count },
        (_, i: number): readonly AutoMovieVector3Tuple[] => [
          [0, i * 10, 0],
          [1, i * 10, 0],
          [3, i * 10, 0],
        ],
      );
      const ids: string[] = [];
      for (let i: number = 0; i < count; ++i)
        ids.push(requireRecoveryValue(owner.get(countedWord(words[i]!), pts[i]!)).id);
      const registerReads: number = reads;
      reads = 0;
      // Re-query every registered boundary in both forward and reversed orientations.
      for (let i: number = 0; i < count; ++i) {
        const fwd = requireRecoveryValue(owner.get(countedWord(words[i]!), pts[i]!));
        const rev = requireRecoveryValue(owner.get(
          countedWord([...words[i]!].reverse()),
          [...pts[i]!].reverse(),
        ));
        assert.equal(fwd.id, ids[i]);
        assert.equal(rev.id, ids[i]);
        assert.equal(fwd.reversed, false);
        assert.equal(rev.reversed, true);
      }
      return { registerReads, hitReads: reads, size: owner.size() };
    }
    const small = runLookupWork(8);
    const large = runLookupWork(64);
    assert.equal(small.size, 8);
    assert.equal(large.size, 64);
    // Exact 8x linear scaling from N=8 to N=64 on both insertion and forward+reversed cache hits.
    assert.equal(large.registerReads, 8 * small.registerReads);
    assert.equal(large.hitReads, 8 * small.hitReads);
  });
});
