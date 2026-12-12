import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { linesCartArchetype } from "./linesCartArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("linesCartArchetype", (): void => {
  test("builds left and right traces and four-point driving lines for a horse cart", (): void => {
    const cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }, 11));
    const lines = requireArchetypeFixture(linesCartArchetype(cart));
    assert.deepEqual(
      lines.map((line): string => line.id),
      ["trace-left", "trace-right", "line-left", "line-right"],
    );
    const leftTrace = lines[0];
    const rightTrace = lines[1];
    assert.ok(leftTrace !== undefined && rightTrace !== undefined);
    assert.equal(leftTrace.radius, AutoMovieArchetypeCart.TRACE);
    const leftEnd = leftTrace.points[1];
    const rightEnd = rightTrace.points[1];
    assert.ok(leftEnd?.type === "trailer" && leftEnd.trailer.type === "part");
    assert.ok(rightEnd?.type === "trailer" && rightEnd.trailer.type === "part");
    assert.ok(Math.abs(leftEnd.trailer.at.y + rightEnd.trailer.at.y) <= 1e-12 && leftEnd.trailer.at.y > 0);
    const leftDriving = lines[2];
    assert.ok(leftDriving !== undefined && leftDriving.points.length === 4);
    assert.equal(leftDriving.points[3]?.type, "trailer");
  });

  test("binds the driving line terminal to the supplied held reader when given", (): void => {
    const cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }, 11));
    const lines = requireArchetypeFixture(linesCartArchetype(cart, (side, seconds) => ({
      x: side === "left" ? 0.3 : -0.3,
      y: 1.2,
      z: seconds,
    })));
    const end = lines[2]?.points[3];
    assert.ok(end?.type === "held");
    assert.deepEqual(end.held(2.5), { x: 0.3, y: 1.2, z: 2.5 });
  });

  test("refuses a cart kind that has no single tree or driving lines", (): void => {
    const wheelbarrow = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wheelbarrow" }, 11));
    assertArchetypeRefused(linesCartArchetype(wheelbarrow), { axis: "kind" });
  });
});
