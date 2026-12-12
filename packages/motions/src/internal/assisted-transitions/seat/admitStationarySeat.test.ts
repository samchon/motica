import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { admitStationarySeat } from "./admitStationarySeat";

const context = (supports: unknown[], props: Record<string, unknown>) =>
  ({ offset: 0, entry: { supports }, prop: (subject: string) => props[subject] }) as unknown as IAutoMovieMotionHumanActionContext;
const seat = (support: unknown) => ({ part: "seat", support });

test("admits a static prop seat, a prop that rests through the end, and ignores hand supports", () => {
  assert.ok(admitStationarySeat(context([seat({ kind: "prop", subject: "chair" })], { chair: { prop: {} } }), 2).success);
  assert.ok(admitStationarySeat(context([seat({ kind: "prop", subject: "cart" })], { cart: { prop: { motion: {} }, restsThrough: () => true } }), 2).success);
  assert.ok(admitStationarySeat(context([{ part: "leftHand", support: { kind: "person", subject: "ben" } }], {}), 2).success);
});

test("refuses a moving prop or a person under the seat or feet as an affordance on the seat", () => {
  for (const [supports, props] of [
    [[seat({ kind: "prop", subject: "cart" })], { cart: { prop: { motion: {} } } }],
    [[{ part: "leftFoot", support: { kind: "prop", subject: "cart" } }], { cart: { prop: {}, restsThrough: () => false } }],
    [[seat({ kind: "person", subject: "ben" })], {}],
  ] as const) {
    const refusal = readMotionFinding(admitStationarySeat(context([...supports], props), 2));
    assert.equal(refusal.path, "seat");
    assert.equal(refusal.kind, "affordance");
  }
});
