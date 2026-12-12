
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { measureCustodyPace } from "./measureCustodyPace";

const WHERE = { subject: "walker", offset: 2 };

/** Pandolf, Givoni and Goldman (1977) per body mass on firm ground, less the standing term. */
function rate(ratio: number, speed: number, grade: number): number {
  return 2 * (1 + ratio) * ratio * ratio + (1 + ratio) * (1.5 * speed * speed + 0.35 * speed * grade);
}

describe("measureCustodyPace", () => {
  test("slows a loaded walk to the speed whose loaded rate equals the unloaded rate", () => {
    for (const [mass, load, speed, grade] of [[70, 10, 1.4, 0], [80, 25, 1.2, 5], [60, 5, 1.6, 12]] as const) {
      const measured = measureCustodyPace(mass, { load, speed, grade }, WHERE);
      assert.ok(measured.success && measured.value !== null);
      const paced = measured.value;
      assert.ok(Math.abs(rate(load / mass, paced.speed, grade) - rate(0, speed, grade)) < 1e-12, `load ${load}`);
      assert.ok(paced.speed < speed);
      assert.equal(paced.share, paced.speed / speed);
    }
  });

  test("keeps the authored speed with no load", () => {
    assert.deepEqual(
      measureCustodyPace(70, { load: 0, speed: 1.3 }, WHERE),
      { success: true, value: { speed: 1.3, share: 1 } },
    );
  });

  test("refuses a negative load, a still walk and a grade outside 0 to 25 percent", () => {
    for (const [props, axis] of [
      [{ load: -1, speed: 1 }, "load"],
      [{ load: 5, speed: 0 }, "speed"],
      [{ load: 5, speed: 1, grade: 26 }, "grade"],
      [{ load: 5, speed: 1, grade: -1 }, "grade"],
    ] as const) {
      const failed = measureCustodyPace(70, props, WHERE);
      assert.ok(!failed.success && failed.errors[0]?.axis === axis, axis);
    }
    const combined = measureCustodyPace(70, { load: -1, speed: 0, grade: 26 }, WHERE);
    assert.ok(!combined.success);
    assert.deepEqual(combined.errors.map(({ axis }) => axis), ["load", "speed", "grade"]);
    assert.ok(combined.errors.every(({ location }) => location?.filmTime === WHERE.offset));
  });

  test("refuses a load no slower pace can carry and reports the heaviest one", () => {
    const failed = measureCustodyPace(70, { load: 70, speed: 1 }, WHERE);
    assert.ok(!failed.success);
    const error = failed.errors[0]!;
    assert.equal(error.axis, "load");
    assert.ok(
      error.feasible?.kind === "range",
      "the refusal reports the heaviest load as a range",
    );
    // At the limit the load term alone spends the unloaded rate: 2 (1 + r) r² = 1.5.
    const r: number = (error.feasible.maximum as number) / 70;
    assert.ok(Math.abs(2 * (1 + r) * r * r - 1.5) < 1e-12, `ratio ${r}`);
  });
});
