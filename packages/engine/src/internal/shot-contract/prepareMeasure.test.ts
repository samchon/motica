import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareMeasure } from "./prepareMeasure";

const reader: Parameters<typeof prepareMeasure>[0] = {
  prepareSpatial: (subject) => ({
    success: true,
    value: (t) => ({
      x: t,
      y: subject.kind === "node" ? subject.id.length : 0,
      z: -t,
    }),
  }),
  prepareSpatialPair: () => ({
    success: true,
    value: (t) => ({
      from: { x: 0, y: 0, z: 0 },
      to: { x: 3 * t, y: 4 * t, z: 0 },
    }),
  }),
  prepareJointAngle: (actor, bone, axis) => ({
    success: true,
    value: (t) => t + actor.length + bone.length + axis.length,
  }),
};
const comparison = { operator: "==", value: 0, tolerance: 0 } as const;

describe("prepareMeasure", (): void => {
  test("a position predicate reads its axis", (): void => {
    const subject = { kind: "node", id: "ab" } as const;
    const y = prepareMeasure(reader, { ...comparison, kind: "position", subject, axis: "y" });
    const z = prepareMeasure(reader, { ...comparison, kind: "position", subject, axis: "z" });
    assert.ok(y.success && z.success);
    assert.equal(y.value(5), 2);
    assert.equal(z.value(5), -5);
  });

  test("a distance predicate is the Euclidean distance of the pair", (): void => {
    const measure = prepareMeasure(reader, {
      ...comparison,
      kind: "distance",
      from: { kind: "node", id: "a" },
      to: { kind: "node", id: "b" },
    });
    assert.ok(measure.success);
    assert.equal(measure.value(2), 10);
  });

  test("a joint predicate reads the prepared joint angle", (): void => {
    const measure = prepareMeasure(reader, {
      ...comparison,
      kind: "joint-angle",
      actor: "ada",
      bone: "head",
      axis: "twist",
    });
    assert.ok(measure.success);
    assert.equal(measure.value(1), 1 + 3 + 4 + 5);
  });
});
