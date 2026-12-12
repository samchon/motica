import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { chainWave } from "../motion-chain/chainWave";

describe("straightTurns", () => {
  /**
   * A peristaltic wave shortens its links along `+Z` and bends none, whether
   * its points anchor or not, and so does one with no strain: each turns its
   * joints by zero, one fewer than its links.
   */
  test("turns every joint of a wave that bends nothing by zero", () => {
    const base = { links: [0.2, 0.3, 0.25, 0.1], wavelength: 0.5, frequency: 1 } as const;
    for (const wave of [
      { ...base, type: "peristaltic", strain: 0.2, duty: 0 },
      { ...base, type: "peristaltic", strain: 0.2, duty: 0.4 },
      { ...base, type: "peristaltic", strain: 0, duty: 0 },
    ] as const) {
      const result = chainWave(wave);
      if (!result.success) throw new Error(`${result.axis}: ${result.fix}`);
      assert.deepStrictEqual(
        result.value.turns(),
        [0, 0, 0].map(() => ({ minimum: 0, maximum: 0 })),
        `duty ${wave.duty}, strain ${wave.strain}`,
      );
    }
  });
});
