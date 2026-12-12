import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieValidateScriptTree,
} from "@automovie/interface";

import { validateScriptTree } from "./validateScriptTree";

const node = (id: string, kind: string, parent: string | null, payload: object = {}, over: object = {}): object => ({
  id,
  kind,
  parent,
  temporal: null,
  interactsWith: [],
  payload,
  ...over,
});

const intent = node("root", "intent", null, { logline: "A heist.", theme: "Trust." });
const scene = node("s1", "scene", "root");
const beat = (id: string, beatId: string, parent: string = "s1", dialogue: object[] = []): object =>
  node(id, "beat", parent, { beat: beatId, dialogue });

const paths = (tree: object[], beats: string[] = ["b1"]): string[] => {
  const result = validateScriptTree({
    tree,
    beats: beats.map((id) => ({ id })),
    logline: "A heist.",
    theme: "Trust.",
  } as unknown as IAutoMovieValidateScriptTree.IProps);
  return result.success
    ? []
    : result.errors.map((v: IAutoMovieConstraintViolation): string => v.path);
};

describe("validateScriptTree", (): void => {
  test("admits one intent refined down to every beat once", (): void => {
    assert.deepEqual(paths([intent, scene, beat("n1", "b1")]), []);
  });

  test("a duplicated node id is refused at the later node", (): void => {
    assert.deepEqual(paths([intent, scene, beat("n1", "b1"), node("s1", "scene", "root")]), ["$input.tree[3].id"]);
  });

  test("the tree has exactly one root, and it is the intent", (): void => {
    // Without the intent the scene's parent dangles and no root remains.
    assert.deepEqual(paths([scene, beat("n1", "b1")]), ["$input.tree", "$input.tree[0].parent"]);
    assert.deepEqual(paths([node("s1", "scene", null), beat("n1", "b1")]), ["$input.tree[0].kind"]);
  });

  test("the intent payload must match the script's logline and theme", (): void => {
    assert.deepEqual(
      paths([node("root", "intent", null, { logline: "A caper.", theme: "Trust." }), scene, beat("n1", "b1")]),
      ["$input.tree[0].payload.logline"],
    );
  });

  test("a parent must exist and be an allowed refinement", (): void => {
    assert.deepEqual(paths([intent, scene, beat("n1", "b1", "ghost")]), ["$input.tree[2].parent"]);
    assert.deepEqual(paths([intent, scene, beat("n1", "b1"), node("a1", "act", "s1")]), ["$input.tree[3].parent"]);
  });

  test("temporal and interaction links name other nodes of the tree", (): void => {
    assert.deepEqual(
      paths([intent, node("s1", "scene", "root", {}, { temporal: "s1", interactsWith: ["s1", "ghost"] }), beat("n1", "b1")]),
      ["$input.tree[1].temporal", "$input.tree[1].interactsWith[0]", "$input.tree[1].interactsWith[1]"],
    );
  });

  test("every beat joins exactly one beat node, whose dialogue anchors are nonnegative", (): void => {
    assert.deepEqual(paths([intent, scene, beat("n1", "b9")]), ["$input.tree[2].payload.beat", "$input.tree"]);
    assert.deepEqual(paths([intent, scene, beat("n1", "b1"), beat("n2", "b1")]), ["$input.tree[3].payload.beat"]);
    assert.deepEqual(
      paths([intent, scene, beat("n1", "b1", "s1", [{ anchor: -1 }, { anchor: null }, { anchor: 0 }])]),
      ["$input.tree[2].payload.dialogue[0].anchor"],
    );
  });
});
