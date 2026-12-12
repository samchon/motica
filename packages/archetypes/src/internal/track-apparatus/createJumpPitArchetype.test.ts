import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeJumpPit } from "../../sport/AutoMovieArchetypeJumpPit";
import { createJumpPitArchetype } from "./createJumpPitArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 1e-12;

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

test("ends the board's far edge on the take-off line at the origin", (): void => {
  const pit = requireArchetypeFixture(createJumpPitArchetype({}, 11));
  const { boardWidth, boardLength } = pit.dimensions;
  assert.ok(boardWidth !== undefined && boardLength !== undefined);
  const board = pit.affordances.find(({ id }) => id === "board");
  assert.ok(board !== undefined);
  near(board.frame.translation, { x: 0, y: 0, z: -boardWidth / 2 });
  assert.equal(board.width, boardLength);
  assert.equal(board.depth, boardWidth);
});

test("fills the sand from the gap beyond the line to the pit's reach, flush with the runway", (): void => {
  const pit = requireArchetypeFixture(createJumpPitArchetype({}, 11));
  const { gap, reach, width } = pit.dimensions;
  assert.ok(gap !== undefined && reach !== undefined && width !== undefined);
  const sand = pit.affordances.find(({ id }) => id === "sand");
  assert.ok(sand !== undefined);
  near(sand.frame.translation, { x: 0, y: 0, z: (gap + reach) / 2 });
  assert.ok(Math.abs((sand.depth ?? NaN) - (reach - gap)) <= ROUNDING);
  assert.equal(sand.width, width);
  const box = pit.parts.find(({ id }) => id === "sand");
  assert.ok(box?.transform !== null && box?.transform !== undefined);
  assert.ok(Math.abs(box.transform.translation.y + AutoMovieArchetypeJumpPit.SAND_DEPTH / 2) <= ROUNDING);
});
