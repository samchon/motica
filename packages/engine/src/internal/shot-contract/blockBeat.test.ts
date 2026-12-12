import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBeatEndState,
  IAutoMovieBlocking,
  IAutoMovieScript,
  IAutoMovieStagedSet,
} from "@automovie/interface";

import { blockBeat } from "./blockBeat";

const script = { beats: [{ id: "hold" }] } as unknown as IAutoMovieScript;
const staged = {
  scene: { nodes: [{ id: "ada" }, { id: "table" }], cameras: [{ id: "a" }, { id: "b" }] },
} as unknown as IAutoMovieStagedSet;

function blocking(over: object = {}): IAutoMovieBlocking {
  return {
    beat: "hold",
    duration: 2,
    actors: [{ node: "ada", anchors: [] }],
    camera: { framing: "medium", move: "static", on: { kind: "node", node: "ada" } },
    ...over,
  } as unknown as IAutoMovieBlocking;
}

function paths(result: ReturnType<typeof blockBeat>): string[] {
  return result.success ? [] : result.errors.map((violation) => violation.path);
}

describe("blockBeat", (): void => {
  test("a staged plan passes with its blocking and no prior state", (): void => {
    const plan: IAutoMovieBlocking = blocking();
    assert.deepEqual(blockBeat(script, staged, plan), { success: true, value: { blocking: plan, previous: null } });
  });

  test("the camera may favour a set piece or another camera, never an unplaced id", (): void => {
    for (const node of ["table", "b"])
      assert.equal(blockBeat(script, staged, blocking({ camera: { framing: "wide", move: "static", on: { kind: "node", node } } })).success, true);
    assert.deepEqual(paths(blockBeat(script, staged, blocking({ camera: { framing: "wide", move: "static", on: { kind: "node", node: "ghost" } } }))), ["$input.camera.on.node"]);
  });

  test("an intent for an unplaced actor is refused at its node", (): void => {
    assert.deepEqual(paths(blockBeat(script, staged, blocking({ actors: [{ node: "ghost" }] }))), ["$input.actors[0].node"]);
  });

  test("coverage needs distinct staged cameras favouring placed subjects", (): void => {
    const coverage = [
      { camera: "a", framing: "close", move: "static", on: { kind: "node", node: "ada" } },
      { camera: "a", framing: "close", move: "static", on: { kind: "node", node: "ada" } },
      { camera: "z", framing: "close", move: "static", on: { kind: "node", node: "ghost" } },
    ];
    assert.deepEqual(paths(blockBeat(script, staged, blocking({ coverage }))), [
      "$input.coverage[1].camera",
      "$input.coverage[2].camera",
      "$input.coverage[2].on.node",
    ]);
  });

  test("a prior state must carry distinct staged actors", (): void => {
    const previous = { actors: [{ node: "ada" }, { node: "ada" }, { node: "ghost" }] } as unknown as IAutoMovieBeatEndState;
    assert.deepEqual(paths(blockBeat(script, staged, blocking(), previous)), ["$previous.actors[1].node", "$previous.actors[2].node"]);
    const resumed = { actors: [{ node: "ada" }] } as unknown as IAutoMovieBeatEndState;
    const result = blockBeat(script, staged, blocking(), resumed);
    assert.ok(result.success && result.value.previous === resumed);
  });
});
