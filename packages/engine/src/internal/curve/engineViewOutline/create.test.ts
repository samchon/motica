import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { create } from "./create";

describe("create", () => {
  test("prepares the natural spline of copied knots on the identity parameter", () => {
    const knots = [
      { site: "a", station: 0, value: 0 },
      { site: "b", station: 1, value: 2 },
    ];
    const result = create({ knots });
    assert.ok(result.success);
    assert.deepEqual(result.value.domain, [0, 1]);
    assert.equal(result.value.parameter, undefined);
    assert.deepEqual(result.value.spline, { xs: [0, 1], ys: [0, 2], curvatures: [0, 0] });
    assert.equal(result.value.hermite, undefined);
    assert.notEqual(result.value.knots[0], knots[0]);
  });

  test("infers an angle parameter between two poles", () => {
    const result = create(
      {
        knots: [
          { site: "low", station: 0, value: 0 },
          { site: "mid", station: 0.5, value: 1 },
          { site: "high", station: 1, value: 0 },
        ],
      },
      { bottom: 0, top: 1 },
    );
    assert.ok(result.success);
    assert.deepEqual(result.value.parameter, { type: "angle", bottom: 0, top: 1 });
    const [x0, x1, x2] = result.value.spline.xs;
    assert.equal(x0, 0);
    assert.ok(Math.abs(x1! - Math.PI / 2) < 1e-15);
    assert.equal(x2, Math.PI);
  });

  test("refuses fewer than two increasing knots", () => {
    const result = create({ knots: [{ site: "a", station: 0, value: 1 }] });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.ok(!result.success && result.errors[0]?.contract === "outline");
    const unordered = create({
      knots: [
        { site: "a", station: 1, value: 0 },
        { site: "b", station: 0, value: 0 },
      ],
    });
    assert.ok(!unordered.success && unordered.errors[0]?.contract === "outline");
  });

  test("refuses a nonzero pole knot and crossed poles", () => {
    const knots = [
      { site: "a", station: 0, value: 1 },
      { site: "b", station: 1, value: 1 },
    ];
    const nonzero = create({ knots }, { bottom: 0 });
    assert.ok(!nonzero.success && nonzero.errors[0]?.contract === "pole knot");
    const crossed = create(
      {
        knots: [
          { site: "a", station: 0, value: 0 },
          { site: "b", station: 1, value: 0 },
        ],
      },
      { bottom: 1, top: 0 },
    );
    assert.ok(!crossed.success && crossed.errors[0]?.contract === "pole knot");
  });

  test("refuses an explicit parameter that disagrees with the pole", () => {
    const result = create(
      {
        knots: [
          { site: "a", station: 0, value: 0 },
          { site: "b", station: 1, value: 1 },
        ],
        parameter: { type: "root", pole: 0, end: "top" },
      },
      { bottom: 0 },
    );
    assert.ok(!result.success && result.errors[0]?.contract === "pole parameter");
  });

  test("builds a Hermite curve only when a jet or range is declared", () => {
    const result = create({
      knots: [
        { site: "a", station: 0, value: 0, jet: { first: 1, second: null } },
        { site: "b", station: 1, value: 1 },
      ],
    });
    assert.ok(result.success && result.value.hermite !== undefined);
    // An authored first derivative is divided by the whole span 1.
    assert.equal(result.success && result.value.hermite!.first[0], 1);
  });
});
