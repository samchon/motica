import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieError, IAutoMovieEnvironmentModule, IAutoMovieTransform } from "@automovie/interface";

import { liftStopHeights } from "./liftStopHeights";

const s: number = Math.SQRT1_2;
const frame = (translation: IAutoMovieTransform["translation"], rotation: IAutoMovieTransform["rotation"]): IAutoMovieTransform => ({
  translation,
  rotation,
  scale: { x: 1, y: 1, z: 1 },
});
/** A shaft at (10, 2, 5) turned a quarter about +Y, so its landing faces world +X. */
const SHAFT = frame({ x: 10, y: 2, z: 5 }, { x: 0, y: s, z: 0, w: s });
const context = (anchors: Record<string, IAutoMovieTransform> = {}, at: IAutoMovieTransform = SHAFT): IAutoMovieEnvironmentModule.IContext => ({
  id: "atrium/lift",
  seed: undefined,
  frame: at,
  anchor: (id: string) => {
    const found = anchors[id];
    if (found === undefined) throw new Error(`no anchor ${id}`);
    return { success: true, value: found };
  },
});

test("checks clearances of resolved sills even when another anchor fails", (): void => {
  const unresolved: IAutoMovieError = {
    domain: "archetype", archetype: "floor", severity: "error", kind: "site",
    axis: "anchor", path: "$input.terrace", value: "upper", feasible: null,
    reason: "The upper sill is missing.", fix: "Place the upper sill.", expected: "a sill",
  };
  const advice: IAutoMovieError = { ...unresolved, severity: "warning", value: "lower" };
  const result: ReturnType<typeof liftStopHeights> = liftStopHeights({
    ...context(),
    anchor: (): ReturnType<IAutoMovieEnvironmentModule.IContext["anchor"]> =>
      ({ success: false, value: null, errors: [unresolved], warnings: [advice] }),
  }, { start: 0, low: 1, roof: { type: "anchor", anchor: "upper" } }, 2.1);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0], unresolved);
  assert.equal(result.errors[1]?.path, '$input.stops["low"]');
  assert.deepEqual(result.warnings, [advice]);
});

test("orders numeric and height stops by local height", (): void => {
  assert.deepEqual(requireArchetypeFixture(liftStopHeights(context(), { roof: 9, lobby: 0, mezzanine: { type: "height", height: 4.5 } }, 2.1)), [
    { id: "lobby", height: 0 },
    { id: "mezzanine", height: 4.5 },
    { id: "roof", height: 9 },
  ]);
});

test("reads a sill anchor on the shaft's axis as its height above the shaft origin", (): void => {
  const sill = frame({ x: 10, y: 5.5, z: 5 }, SHAFT.rotation);
  const [, upper] = requireArchetypeFixture(liftStopHeights(context({ "deck/sill": sill }), { ground: 0, deck: { type: "anchor", anchor: "deck/sill" } }, 2.1));
  assert.equal(upper?.id, "deck");
  assert.ok(upper && Math.abs(upper.height - 3.5) <= 1e-12, `${upper?.height}`);
});

test("refuses a sill off the shaft's axis or facing another landing", (): void => {
  const off = frame({ x: 10.5, y: 5.5, z: 5 }, SHAFT.rotation);
  assertArchetypeRefusalReason(liftStopHeights(context({ sill: off }), { ground: 0, deck: { type: "anchor", anchor: "sill" } }, 2.1), /^Lift atrium\/lift stop deck sill must lie on the shaft's vertical axis\.$/);
  const turned = frame({ x: 10, y: 5.5, z: 5 }, { x: 0, y: 0, z: 0, w: 1 });
  assertArchetypeRefusalReason(liftStopHeights(context({ sill: turned }), { ground: 0, deck: { type: "anchor", anchor: "sill" } }, 2.1), /^Lift atrium\/lift stop deck sill must face the same upright landing as the shaft\.$/);
});

test("refuses stops closer than a door height apart, one stop, a bad name and a tilted shaft", (): void => {
  assertArchetypeRefusalReason(liftStopHeights(context(), { a: 0, b: 2.1 }, 2.1), /^Lift atrium\/lift stops a and b need more than 2\.1 metres between sills for distinct openings\.$/);
  assert.doesNotThrow(() => requireArchetypeFixture(liftStopHeights(context(), { a: 0, b: 2.2 }, 2.1)));
  assertArchetypeRefusalReason(liftStopHeights(context(), { a: 0 }, 2.1), /requires at least two stops/);
  for (const name of ["", " a", "a/b"]) assertArchetypeRefusalReason(liftStopHeights(context(), { [name]: 0, b: 5 }, 2.1), /has an invalid stop name/, JSON.stringify(name));
  const tilted = frame(SHAFT.translation, { x: Math.sin(0.05), y: 0, z: 0, w: Math.cos(0.05) });
  assertArchetypeRefusalReason(liftStopHeights(context({}, tilted), { a: 0, b: 5 }, 2.1), /^Lift atrium\/lift must be upright\.$/);
});
