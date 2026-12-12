import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryTrackLinkage } from "@automovie/interface";

import { createRecoveryConflictingSceneFixture } from "../test/recovery/createRecoveryConflictingSceneFixture";
import { linkRecoveryCameraTracks } from "./linkRecoveryCameraTracks";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("linkRecoveryCameraTracks", (): void => {
  for (const field of ["maxObservations", "maxTracks"] as const)
    test(`reports the first reciprocal link exceeding ${field}`, (): void => {
      const fixture: ReturnType<typeof createRecoveryConflictingSceneFixture> = createRecoveryConflictingSceneFixture();
      const limited: ReturnType<typeof linkRecoveryCameraTracks> = linkRecoveryCameraTracks(
        fixture.features, fixture.pairs, { ...fixture.input.budget, [field]: 1 },
      );
      assert.ok(!limited.success);
      assert.equal(limited.value, null);
      assert.equal(limited.errors[0]?.path, `$input.budget.${field}`);
      assert.deepEqual(limited.errors[0]?.value, { required: 2, limit: 1 });
      assert.match(limited.errors[0]!.reason, /linked (observation|track) budget exhausted/u);
    });

  test("reports transitive conflicts in reciprocal image tracks", (): void => {
    const fixture: ReturnType<typeof createRecoveryConflictingSceneFixture> =
      createRecoveryConflictingSceneFixture();
    const linked: IAutoMovieRecoveryTrackLinkage =
      requireRecoveryValue(linkRecoveryCameraTracks(
        fixture.features,
        fixture.pairs,
        fixture.input.budget,
      ));
    assert.deepStrictEqual(
      [linked.conflictingComponents, linked.tracks.length],
      [1, 70],
      "one conflicting component of two merged tracks",
    );
  });
});
