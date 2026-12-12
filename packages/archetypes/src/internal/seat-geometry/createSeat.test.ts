import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeSeat } from "../../furniture/AutoMovieArchetypeSeat";
import { createSeat } from "./createSeat";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** Blackler et al. 2018's chair seat height band, 0.43 to 0.457 m. */
const CHAIR: readonly [number, number] = [0.43, 0.457];

test("seats a dining chair at its band's midpoint unseeded and replays a seeded height", (): void => {
  const at = (seed?: number): number => requireArchetypeFixture(createSeat({ kind: "dining" }, seed)).affordance("seat").frame.translation.y;
  assert.ok(Math.abs(at() - (CHAIR[0] + CHAIR[1]) / 2) <= 1e-12);
  const sampled: number = at(31);
  assert.ok(sampled >= CHAIR[0] && sampled <= CHAIR[1]);
  assert.equal(at(31), sampled);
});

test("keeps an authored dining height and refuses one outside the band", (): void => {
  assert.equal(requireArchetypeFixture(createSeat({ kind: "dining", seatHeight: 0.44 })).dimensions.seatHeight, 0.44);
  for (const seatHeight of [0.5, Infinity])
    assertArchetypeRefused(createSeat({ kind: "dining", seatHeight }), { kind: "parameter", archetype: "seat", axis: "seatHeight", value: seatHeight, feasible: { kind: "range", minimum: CHAIR[0], maximum: CHAIR[1], unit: "m" } });
});

test("centres each sitter on their own 610 mm place of a bench", (): void => {
  // Two NKBA places of 0.61 m; ADA 903.5's 0.43 to 0.485 m seat at its midpoint.
  const bench = requireArchetypeFixture(createSeat({ kind: "bench" }));
  assert.ok(Math.abs((bench.affordance("seat").width ?? NaN) - 2 * 0.61) <= 1e-12);
  for (const [ratio, x] of [
    [0.25, -0.305],
    [0.75, 0.305],
  ] satisfies [number, number][]) {
    const at = bench.site("seat", ratio).translation;
    assert.ok(Math.hypot(at.x - x, at.y - (0.43 + 0.485) / 2, at.z) <= 1e-12);
  }
});

test("gives one seat width to each authored place", (): void => {
  for (const [params, places] of [
    [{ kind: "dining", places: 1 }, 1],
    [{ kind: "bench", places: 3 }, 3],
  ] satisfies [AutoMovieArchetypeSeat.IParams, number][]) {
    const seat = requireArchetypeFixture(createSeat(params, 31));
    assert.ok(Math.abs((seat.affordance("seat").width ?? NaN) - places * (seat.dimensions.seatWidth ?? NaN)) <= 1e-12);
  }
});

test("hangs a bar stool's footrest a chair's seat height under its seat", (): void => {
  // The drop band is the chair band; unseeded it takes the midpoint.
  const stool = requireArchetypeFixture(createSeat({ kind: "barStool", seatHeight: 0.78 }));
  assert.ok(Math.abs(stool.affordance("footrest").frame.translation.y - (0.78 - (CHAIR[0] + CHAIR[1]) / 2)) <= 1e-12);
});

test("emits an upright seat disc at both ends of the Blackler stool and NKBA bar stool bands", (): void => {
  // NKBA's 42 in counter less 12 or 10 in of knee room.
  for (const [kind, height, diameter] of [
    ["stool", 0.43, 0.3],
    ["stool", 0.457, 0.35],
    ["barStool", 1.067 - 12 * 0.0254, 0.3],
    ["barStool", 1.067 - 10 * 0.0254, 0.35],
  ] satisfies ["stool" | "barStool", number, number][]) {
    const seat = requireArchetypeFixture(createSeat({ kind, seatHeight: height, seatWidth: diameter }))
      .shapes()
      .find((shape): boolean => shape.id === "seat");
    assert.ok(seat?.kind === "hull", `${kind} has a seat disc`);
    const { x, y, z, w } = seat.transform.rotation;
    assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z), Math.abs(Math.abs(w) - 1)) <= 1e-9, `${kind} is upright`);
    const top: number = seat.transform.position.y + Math.max(...seat.points.map((point): number => point.y));
    const across: number[] = seat.points.map((point): number => point.x);
    assert.ok(Math.abs(top - height) <= 1e-9, `${kind}: top ${top}, ${height} expected`);
    assert.ok(Math.abs(Math.max(...across) - Math.min(...across) - diameter) <= 1e-9, `${kind}: ${diameter} m wide`);
  }
});

test("seats a backless bench like a bench, with no back to lean on or grip", (): void => {
  // ADA 903.5 height and 903.3 depth bands, NKBA's 610 mm per place, no 903.4 back.
  const bench = requireArchetypeFixture(createSeat({ kind: "backlessBench", places: 3 }, 31));
  assert.equal(bench.dimensions.backHeight, undefined);
  assert.ok(bench.shapes().every((shape): boolean => shape.id !== "back"));
  for (const id of ["back", "grip"] as const)
    assert.throws((): unknown => bench.affordance(id));
  assert.ok(Math.abs((bench.affordance("seat").width ?? NaN) - 3 * 0.61) <= 1e-12);
  assert.ok(Math.abs((bench.affordance("lie").width ?? NaN) - 3 * 0.61) <= 1e-12);
  const height: number = bench.affordance("seat").frame.translation.y;
  assert.ok(height >= 0.43 && height <= 0.485);
  assertArchetypeRefused(createSeat({ kind: "backlessBench", backHeight: 0.455 }), { axis: "backHeight" });
});

test("breaks a breakaway chair's legs and back off at its authored energy and keeps the seat", (): void => {
  const chair = requireArchetypeFixture(createSeat({ kind: "dining", fractureEnergy: 40 }, 31));
  const momentum = { x: 0, y: -4, z: 0 };
  assert.equal(requireArchetypeFixture(chair.broken({ energy: 39.9, momentum })), null);
  const pieces: ReturnType<typeof chair.broken>["value"] = requireArchetypeFixture(chair.broken({ energy: 40, momentum }));
  assert.ok(pieces !== null);
  assert.deepEqual(
    pieces.fragments.map((piece): string => piece.id),
    ["leg-front-left", "leg-front-right", "leg-back-left", "leg-back-right", "back"],
  );
  assert.deepEqual(pieces.remainder?.parts.map((part): string => part.id), ["seat"]);
  assert.equal(requireArchetypeFixture(requireArchetypeFixture(createSeat({ kind: "dining" }, 31)).broken({ energy: 1e6, momentum })), null);
});

test("refuses a breakaway calibration that is not positive or a seat with no legs to break", (): void => {
  for (const fractureEnergy of [0, -1, Infinity, NaN])
    assertArchetypeRefused(createSeat({ kind: "stool", fractureEnergy }), { axis: "fractureEnergy" });
  assertArchetypeRefused(createSeat({ kind: "office", fractureEnergy: 40 }), { axis: "fractureEnergy" });
  assertArchetypeRefused(createSeat({ kind: "sofa", fractureEnergy: 40 }), { axis: "fractureEnergy" });
});
