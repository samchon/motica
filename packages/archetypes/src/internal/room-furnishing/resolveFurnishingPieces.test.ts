import assert from "node:assert/strict";
import { expect, test } from "vitest";
import type { IAutoMovieFurnishingRelation, IAutoMovieModel, IAutoMoviePropBox } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import type { IResolveFurnishingPiecesProps } from "./IResolveFurnishingPiecesProps";
import { resolveFurnishingPieces } from "./resolveFurnishingPieces";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";

const ROOM: IFurnishingRectRect = { minX: -5, maxX: 5, minZ: -3, maxZ: 3 };
const MODEL: IAutoMovieModel = {
  id: "piece",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
};
const box = (x: number, y: readonly [number, number], z: number): IAutoMoviePropBox => ({
  min: { x: -x, y: y[0], z: -z },
  max: { x, y: y[1], z },
});
// A 0.6 m square counter standing on its origin.
const COUNTER = box(0.3, [0, 0.9], 0.3);
const piece = (place: IAutoMovieFurnishingRelation, extra: Partial<IResolveFurnishingPiecesPiece> = {}): IResolveFurnishingPiecesPiece => ({
  model: MODEL,
  bounds: COUNTER,
  place,
  ...extra,
});
const tryResolve = (
  pieces: Record<string, IResolveFurnishingPiecesPiece>,
  props: Partial<IResolveFurnishingPiecesProps> = {},
) => resolveFurnishingPieces({ id: "kitchen", room: ROOM, aisle: 1, overrides: undefined, pieces, blocked: new Map(), ...props });
const resolve = (
  pieces: Record<string, IResolveFurnishingPiecesPiece>,
  props: Partial<IResolveFurnishingPiecesProps> = {},
) => requireArchetypeFixture(tryResolve(pieces, props));

function near<K extends string>(actual: Readonly<Record<K, number>> | undefined, expected: Readonly<Record<K, number>>): void {
  assert.ok(actual, "placed");
  for (const key in expected)
    assert.ok(Math.abs(actual[key] - expected[key]) <= 1e-12, `${key}: ${actual[key]} is not ${expected[key]}`);
}

test("runs wall pieces from the wall's start corner, back face on the wall, each `gap` past its `after` piece", (): void => {
  const { placed, walls } = resolve({
    a: piece({ kind: "wall", wall: "-z", offset: 1 }),
    b: piece({ kind: "wall", wall: "-z", after: "a", gap: 0.2 }),
  });
  near(placed.get("a")?.rect, {minX: -4, maxX: -3.4, minZ: -3, maxZ: -2.4 });
  near(placed.get("b")?.rect, {minX: -3.2, maxX: -2.6, minZ: -3, maxZ: -2.4 });
  assert.deepEqual([...walls], [["a", "-z"], ["b", "-z"]]);
});

test("turns each wall's run so the piece's front faces into the room", (): void => {
  const { placed } = resolve({
    east: piece({ kind: "wall", wall: "+x", offset: 1 }),
    north: piece({ kind: "wall", wall: "+z", offset: 1 }),
    west: piece({ kind: "wall", wall: "-x", offset: 1 }),
  });
  // Each run starts at the corner its wall reaches after the -z wall, turning anticlockwise seen from above.
  near(placed.get("east")?.rect, {minX: 4.4, maxX: 5, minZ: -2, maxZ: -1.4 });
  near(placed.get("north")?.rect, {minX: 3.4, maxX: 4, minZ: 2.4, maxZ: 3 });
  near(placed.get("west")?.rect, {minX: -5, maxX: -4.4, minZ: 1.4, maxZ: 2 });
});

test("hangs a wall piece at its elevation, or keeps an underside above its origin where it is", (): void => {
  const cabinet = box(0.3, [0.2, 0.9], 0.15);
  const { placed } = resolve({
    low: piece({ kind: "wall", wall: "-z", offset: 0 }, { bounds: cabinet }),
    high: piece({ kind: "wall", wall: "-z", offset: 2, elevation: 1.5 }, { bounds: cabinet }),
  });
  assert.equal(placed.get("low")?.y, 0);
  const high = placed.get("high");
  assert.ok(high);
  assert.equal(high.y + cabinet.min.y, 1.5);
});

test("stands a facing piece `distance` from its target's front, turned to face it", (): void => {
  const table = box(0.5, [0, 0.75], 0.4);
  const chair = box(0.25, [0, 0.9], 0.25);
  const { placed } = resolve({
    table: piece({ kind: "at", at: { x: 1, z: 0 }, heading: 90 }, { bounds: table }),
    chair: piece({ kind: "facing", target: "table", distance: 0.1, offset: 0.2 }, { bounds: chair }),
  });
  const seat = placed.get("chair");
  assert.ok(seat);
  // The table's front faces +X; the chair faces back at it, 0.1 m past it.
  near({ x: seat.x, z: seat.z }, { x: 1 + 0.4 + 0.1 + 0.25, z: -0.2 });
  near(seat.rect, { minX: 1.5, maxX: 2, minZ: -0.45, maxZ: 0.05 });
});

test("reserves a front clearance at least an aisle wide and lets clearances share floor", (): void => {
  const blocked = new Map<string, IFurnishingRectRect>();
  resolve(
    {
      a: piece({ kind: "wall", wall: "-z", offset: 1 }, { clear: [{ depth: 1.067 }] }),
      b: piece(
        { kind: "wall", wall: "-z", after: "a", gap: 0.3 },
        { clear: [{ depth: 1.067 }, { side: "left", depth: 0.3, width: 0.6, name: "side" }] },
      ),
    },
    { blocked },
  );
  // The two front clearances overlap by 0.1 m.
  near(blocked.get("a/clear/front"),{ minX: -4.2, maxX: -3.2, minZ: -2.4, maxZ: -1.333 });
  near(blocked.get("b/clear/front"),{ minX: -3.3, maxX: -2.3, minZ: -2.4, maxZ: -1.333 });
  // A left clearance reaches out of the box's local -X face, here the run's start side.
  near(blocked.get("b/clear/side"),{ minX: -3.4, maxX: -3.1, minZ: -3, maxZ: -2.4 });
});

test("refuses a clearance a box enters, one outside the room, a repeated name and an empty one", (): void => {
  assert.match(
    requireFurnishingRefusal(tryResolve({
        a: piece({ kind: "wall", wall: "-z", offset: 1 }),
        b: piece({ kind: "wall", wall: "-z", after: "a" }, { clear: [{ side: "left", depth: 0.5, width: 0.6 }] }),
    })).reason,
    /^kitchen a blocks b left clearance$/,
  );
  assert.match(requireFurnishingRefusal(tryResolve({ a: piece({ kind: "wall", wall: "-z", offset: 0 }, { clear: [{ side: "left", depth: 0.1 }] }) })).reason, /kitchen a left clearance is outside the usable room/);
  assert.match(
    requireFurnishingRefusal(tryResolve({ a: piece({ kind: "at", at: { x: 0, z: 0 } }, { clear: [{ depth: 0.5 }, { depth: 0.7 }] }) })).reason,
    /kitchen a names clearance "front" twice/,
  );
  assert.match(requireFurnishingRefusal(tryResolve({ a: piece({ kind: "at", at: { x: 0, z: 0 } }, { clear: [{ depth: 0 }] }) })).reason, /kitchen a front clearance needs a positive depth and width/);
});

test("refuses a later piece entering an earlier clearance at its role", (): void => {
  expect(requireFurnishingRefusal(tryResolve({
        a: piece({ kind: "wall", wall: "-z", offset: 1 }, { clear: [{ depth: 1.067 }] }),
        b: piece({ kind: "at", at: { x: -3.7, z: -1.8 } }),
  }))).toMatchObject(
    { domain: "archetype", axis: "b", reason: "the box overlaps a/clear/front" },
  );
});

test("places an overridden role at the override and refuses it under `overrides.<role>`", (): void => {
  const { placed } = resolve(
    { a: piece({ kind: "wall", wall: "-z", offset: 1 }) },
    { overrides: { a: { at: { x: 2, z: 1 }, heading: 90 } } },
  );
  assert.deepEqual([placed.get("a")?.x, placed.get("a")?.z], [2, 1]);
  assert.equal(
    requireFurnishingRefusal(tryResolve({ a: piece({ kind: "at", at: { x: 0, z: 0 } }) }, { overrides: { a: { at: { x: 4.9, z: 0 } } } })).axis,
    "overrides.a.x",
  );
});

test("refuses relations naming a later, missing or other-wall piece and misused offsets", (): void => {
  const cases: Array<[Record<string, IResolveFurnishingPiecesPiece>, RegExp]> = [
    [
      { b: piece({ kind: "facing", target: "a", distance: 0 }), a: piece({ kind: "at", at: { x: 0, z: 0 } }) },
      /kitchen b place.target "a" is a later piece; a relation names only an earlier one/,
    ],
    [{ b: piece({ kind: "facing", target: "z", distance: 0 }) }, /kitchen b place.target "z" names no piece of the room/],
    [
      { a: piece({ kind: "at", at: { x: 0, z: 0 } }), b: piece({ kind: "facing", target: "a", distance: -0.1 }) },
      /kitchen b place.distance needs a nonnegative distance/,
    ],
    [
      { a: piece({ kind: "wall", wall: "-z", offset: 0 }), b: piece({ kind: "wall", wall: "+x", after: "a" }) },
      /kitchen b place.after "a" is not on wall \+x/,
    ],
    [
      { a: piece({ kind: "wall", wall: "-z", offset: 0 }), b: piece({ kind: "wall", wall: "-z", after: "a", offset: 1 }) },
      /kitchen b place.offset applies only without place.after; use place.gap/,
    ],
    [{ a: piece({ kind: "wall", wall: "-z", gap: 1 }) }, /kitchen a place.gap applies only with place.after; use place.offset/],
    [{ a: piece({ kind: "wall", wall: "-z", elevation: -0.1 }) }, /kitchen a place needs an offset, a gap and a nonnegative elevation/],
  ];
  for (const [pieces, reason] of cases) assert.match(requireFurnishingRefusal(tryResolve(pieces)).reason, reason);
});
