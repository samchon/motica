import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPreparedContact } from "@automovie/interface";

import { preparedMotion } from "../test/motions/preparedMotion";
import { prepareReadHumanSupports } from "./prepareReadHumanSupports";

/** A foot planted throughout, a seat bearing from three quarters on, and a grip. */
const CONTACTS: IAutoMovieMotionHumanPreparedContact[] = [
  { part: "leftFoot", kind: "plant", support: { kind: "ground" }, start: 0, end: 1 },
  { part: "seat", kind: "seat", support: { kind: "prop", subject: "stool", point: "disc" }, start: 0.75, end: 1 },
  { part: "rightHand", kind: "grip", support: { kind: "prop", subject: "rail", point: "bar" }, start: 0, end: 1 },
];

/** A four-second segment placed at film second 2. */
function segment(ends?: { kind: "airborne" }) {
  return {
    offset: 2,
    motion: { ...preparedMotion.of([]), end: 4, contacts: CONTACTS, ...(ends === undefined ? {} : { ends }) },
  };
}

test("stands on both feet before any action", () => {
  assert.deepEqual(
    prepareReadHumanSupports(undefined)(0).map(({ part }) => part),
    ["leftFoot", "rightFoot"],
  );
});

test("opens each bearing window at its share of the placed segment, grips aside", () => {
  const read = prepareReadHumanSupports(segment());
  // 4.5 s is 5/8 of the way: the seat has not yet borne.
  assert.deepEqual(read(4.5).map(({ part }) => part), ["leftFoot"]);
  // 5 s is exactly 3/4: the seat bears from its first instant.
  const seated = read(5);
  assert.deepEqual(seated.map(({ part }) => part), ["leftFoot", "seat"]);
  assert.deepEqual(seated[1], { part: "seat", kind: "seat", support: { kind: "prop", subject: "stool", point: "disc" } });
  // A terminal window stays open after the segment, and reads in any order agree.
  assert.deepEqual(read(9).map(({ part }) => part), ["leftFoot", "seat"]);
  assert.deepEqual(read(4.5).map(({ part }) => part), ["leftFoot"]);
});

test("bears nothing from the takeoff of a segment that ends airborne", () => {
  const read = prepareReadHumanSupports(segment({ kind: "airborne" }));
  assert.deepEqual(read(5.9).map(({ part }) => part), ["leftFoot", "seat"]);
  assert.deepEqual(read(6), []);
});

/**
 * The closing foot's contact and its named footfall share a boundary on the film clock.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the last-footfall cut and the closing plant it should carry.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the same prepared support once before the footfall and once at the cut.
 * @evidence contracts/development/testing.md#independent-expectations The independently placed footfall is offset plus 0.245 seconds. The new foot must open at that instant.
 */
test("a cut at the last footfall enters with the closing foot planted", () => {
  const offset: number = 0.1;
  const duration: number = 0.5;
  const footfall: number = 0.245;
  const read = prepareReadHumanSupports({
    offset,
    motion: {
      ...preparedMotion.of([]),
      end: duration,
      events: [{ name: "lastFootfall", time: footfall }],
      contacts: [
        {
          part: "leftFoot",
          kind: "plant",
          support: { kind: "ground" },
          start: 0,
          end: 1,
        },
        {
          part: "rightFoot",
          kind: "plant",
          support: { kind: "ground" },
          start: footfall / duration,
          end: 1,
        },
      ],
    },
  });
  const cut: number = offset + footfall;
  assert.deepEqual(read(cut - 1e-9).map(({ part }) => part), ["leftFoot"]);
  assert.deepEqual(read(cut).map(({ part }) => part), ["leftFoot", "rightFoot"]);
});

test("releases an interior window at its end share and clamps seconds outside the segment", () => {
  // The left foot bears over shares [0, 0.5), the right foot from 0.25 on; a strike is no support.
  const read = prepareReadHumanSupports({
    offset: 2,
    motion: {
      ...preparedMotion.of([]),
      end: 4,
      contacts: [
        { part: "leftFoot", kind: "plant", support: { kind: "ground" }, start: 0, end: 0.5 },
        { part: "rightFoot", kind: "plant", support: { kind: "ground" }, start: 0.25, end: 1 },
        { part: "leftHand", kind: "strike", support: { kind: "ground" }, start: 0, end: 1 },
      ],
    },
  });
  const parts = (t: number): string[] => read(t).map(({ part }) => part);
  // 3 s is share 1/4, 4 s is share 1/2, 5 s is share 3/4.
  assert.deepEqual(parts(3), ["leftFoot", "rightFoot"]);
  assert.deepEqual(parts(3.999), ["leftFoot", "rightFoot"]);
  assert.deepEqual(parts(4), ["rightFoot"]);
  assert.deepEqual(parts(5), ["rightFoot"]);
  // Before the offset the share holds at 0; after the end it holds at 1.
  assert.deepEqual(parts(1), ["leftFoot"]);
  assert.deepEqual(parts(9), ["rightFoot"]);
});

test("returns each bearing contact with its support, region, socket and load unchanged", () => {
  const stirrup: IAutoMovieMotionHumanPreparedContact = {
    part: "leftFoot", kind: "plant", support: { kind: "prop", subject: "horse", point: "leftStirrup" },
    region: "soleLeft", socket: "ball", load: 0, start: 0, end: 1,
  };
  const offset: IAutoMovieMotionHumanPreparedContact = {
    part: "rightFoot", kind: "plant", support: { kind: "ground" },
    socket: { x: 0, y: -1 / 16, z: 1 / 8 }, start: 0, end: 1,
  };
  const read = prepareReadHumanSupports({
    offset: 0,
    motion: { ...preparedMotion.of([]), end: 1, contacts: [stirrup, offset] },
  });
  assert.deepEqual(read(0.5), [
    { part: "leftFoot", kind: "plant", support: { kind: "prop", subject: "horse", point: "leftStirrup" }, region: "soleLeft", socket: "ball", load: 0 },
    { part: "rightFoot", kind: "plant", support: { kind: "ground" }, socket: { x: 0, y: -1 / 16, z: 1 / 8 } },
  ]);
});
