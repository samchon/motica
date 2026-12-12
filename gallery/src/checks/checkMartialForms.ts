import assert from "node:assert/strict";

import type { checkSceneTakes } from "./checkSceneTakes";

/** The students bow on one cue after completing their different forms. */
export const checkMartialForms: checkSceneTakes.IReader = {
  scene: "martial-forms",
  takes: [0, 1, 2, 3],
  read: ({ performance }) => {
    const reset = performance.segments("k2").at(-2);
    assert.ok(reset?.name === "stand", "k2 resets to stand before the bow");
    const bows = ["k1", "k2", "k3"].map((subject): number => {
      const bow = performance.segments(subject).at(-1);
      assert.ok(
        bow?.name === "gesture" && "kind" in bow.params && bow.params.kind === "bow",
        `${subject} does not finish with its bow`,
      );
      assert.ok(bow.end > bow.entryTime, `${subject} has no time to show its bow`);
      return bow.entryTime;
    });
    assert.deepEqual(bows, [reset.end, reset.end, reset.end]);
  },
};
