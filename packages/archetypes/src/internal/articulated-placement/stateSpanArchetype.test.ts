import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { stateSpanArchetype } from "./stateSpanArchetype";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const HAND: IAutoMovieAffordance = {
  id: "hand",
  kind: "rein",
  length: 1,
  frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 1, z: 0 }),
  extent: null,
};
const PIN: IAutoMovieAffordance = {
  id: "pin",
  kind: "handle",
  frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 1, z: 3 }),
  extent: null,
};
const STRAIGHT: AutoMovieArchetypeSpan.ISpan = {
  id: "run",
  from: { type: "affordance", affordance: "hand" },
  to: { type: "affordance", affordance: "pin" },
  radius: 0.01,
  length: 4,
};

test("extends both overhangs before judging the slack", (): void => {
  // 3 m between the grips plus 0.5 m and 0.25 m beyond them is 3.75 m, under 4 m.
  const span: AutoMovieArchetypeSpan.ISpan = {
    ...STRAIGHT,
    from: { type: "affordance", affordance: "hand", overhang: 0.5 },
    to: { type: "affordance", affordance: "pin", overhang: 0.25 },
  };
  assert.deepEqual(requireArchetypeFixture(stateSpanArchetype("line", span, [], [HAND, PIN])), {
    from: { x: 0, y: 1, z: -0.5 },
    to: { x: 0, y: 1, z: 3.25 },
    length: 3.75,
    slack: true,
  });
});

test("admits the largest representable length between finite anchors", (): void => {
  const maximum: number = Number.MAX_VALUE;
  assert.equal(
    requireArchetypeFixture(stateSpanArchetype("line", STRAIGHT, [], anchors(-maximum / 2, maximum / 2))).length,
    maximum,
  );
});

test("refuses finite anchors or overhangs whose line overflows", (): void => {
  const end: number = 2 ** 1023;
  for (const [span, at] of [
    [STRAIGHT, anchors(-Number.MAX_VALUE, Number.MAX_VALUE)],
    [
      { ...STRAIGHT, from: { type: "affordance", affordance: "hand", overhang: end } },
      anchors(0, end),
    ],
  ] satisfies [AutoMovieArchetypeSpan.ISpan, IAutoMovieAffordance[]][])
    assertArchetypeRefused(stateSpanArchetype("line", span, [], at), {
      domain: "archetype",
      axis: "run",
      value: Infinity,
    });
});

function anchors(left: number, right: number): IAutoMovieAffordance[] {
  return [
    { ...HAND, frame: AutoMovieArchetypeFrame.upright({ x: left, y: 0, z: 0 }) },
    { ...PIN, frame: AutoMovieArchetypeFrame.upright({ x: right, y: 0, z: 0 }) },
  ];
}
