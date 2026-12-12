import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareStance } from "./prepareStance";

const identity = { x: 0, y: 0, z: 0, w: 1 };
const carrier = (t: number) => ({ translation: { x: 0, y: 0, z: t }, rotation: identity, scale: { x: 1, y: 1, z: 1 } });

describe("prepareStance", () => {
  test("plants under the mount at the window's middle second on the ground height", () => {
    const stance = prepareStance({ carrier, mount: { x: 0.1, y: 0.9, z: 0 }, end: 10 } as never, { height: (): number => 0.25 }, 0.01);
    assert.deepEqual(stance({ index: 2, start: 1, end: 3 }), {
      success: true,
      value: { index: 2, start: 1, end: 3, position: { x: 0.1, y: 0.25, z: 2 }, heading: 0 },
    });
  });
  test("plants an endless stance at the middle of its part in the planned window", () => {
    const stance = prepareStance({ carrier, mount: { x: 0, y: 0, z: 0 }, end: 4 } as never, { height: (): number => 0 }, 0.01);
    const planted = stance({ index: 0, start: 2, end: Infinity });
    assert.ok(planted.success && planted.value.position.z === 3);
  });
  test("copies a sampled ground normal", () => {
    const normal = { x: 0, y: 1, z: 0 };
    const stance = prepareStance({ carrier, mount: { x: 0, y: 0, z: 0 }, end: 1 } as never, { height: (): number => 9, sample: () => ({ height: 1, normal }) }, 0.01);
    const planted = stance({ index: 0, start: 0, end: 1 });
    assert.ok(planted.success && planted.value.position.y === 1);
    assert.ok(planted.success && planted.value.normal !== normal);
    assert.deepEqual(planted.success && planted.value.normal, normal);
  });
  test("names the stance in a foothold refusal", () => {
    const stance = prepareStance({ carrier, mount: { x: 0, y: 0, z: 0 }, end: 1, foothold: { sole: [], radius: 0 } } as never, { height: (): number => 0 }, 0.01);
    const refused = stance({ index: 4, start: 0.5, end: 1 });
    assert.ok(!refused.success && refused.errors[0]!.reason.startsWith("stance 4 at 0.5 s: "));
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.cause, "sole");
    assert.deepEqual(refused.errors[0]?.location, { filmTime: 0.75, point: { x: 0, y: 0, z: 0.75 } });
  });
});
