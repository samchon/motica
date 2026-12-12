import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanSelectiveSetDown,
} from "@automovie/interface";

import { selectiveSetDownStage } from "./selectiveSetDownStage";

function episode(): IAutoMovieMotionHumanSelectiveSetDown.IStage {
  return {
    id: "place-die",
    performer: "actor",
    hand: "right",
    selected: { prop: "die", grip: "top" },
    retained: { prop: "coin", grip: "rim" },
    table: { prop: "desk", face: "top", mark: { x: 0.12, y: 0, z: -0.05 } },
  };
}

describe("selectiveSetDownStage", () => {
  test("refuses a blank episode id or blank performer subject on selectiveSetDown.id", () => {
    for (const bad of [
      { ...episode(), id: "   " },
      { ...episode(), performer: "" },
    ]) {
      const refused: ReturnType<typeof selectiveSetDownStage> = selectiveSetDownStage(bad);
      assert.ok(!refused.success);
      assert.deepEqual([refused.errors[0]?.kind, refused.errors[0]?.path], ["parameter", "selectiveSetDown.id"]);
    }
  });

  test("stages a single-step chain with the episode anchor and isolates nested inputs from mutation", () => {
    const input: IAutoMovieMotionHumanSelectiveSetDown.IStage = episode();
    const staged: ReturnType<typeof selectiveSetDownStage> = selectiveSetDownStage(input);
    assert.ok(staged.success);
    const { chain }: typeof staged.value = staged.value;
    // Mutating the caller's nested objects after staging must not alter the staged params.
    input.selected.prop = "mutated-selected";
    input.retained.grip = "mutated-grip";
    input.table.mark.x = 99;

    assert.equal(chain.subject, "actor");
    assert.equal(chain.node.type, "sequence");
    if (chain.node.type !== "sequence") return;
    assert.equal(chain.node.parts.length, 1);
    const leaf: (typeof chain.node.parts)[number] = chain.node.parts[0]!;
    assert.equal(leaf.type, "intent");
    if (leaf.type !== "intent") return;
    assert.equal(leaf.intent.subject, "actor");
    assert.equal(leaf.intent.capability, "selectiveSetDown/place-die");
    assert.equal(leaf.intent.anchor, "place-die");
    const playing = leaf.intent.parameters?.playing as IAutoMovieMotionHumanPlaying<IAutoMovieMotionHumanSelectiveSetDown.IStage>;
    assert.equal(playing.params.selected.prop, "die");
    assert.equal(playing.params.retained.grip, "rim");
    assert.equal(playing.params.table.mark.x, 0.12);
  });
});
