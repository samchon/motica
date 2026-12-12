import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieComposition, IAutoMovieMotionHumanPlaying } from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../../chain/AutoMovieMotionHumanChain";
import { clearMug } from "./clearMug";

function capabilities(node: IAutoMovieComposition): string[] {
  if (node.type !== "sequence") return [];
  return node.parts.map((part): string =>
    part.type === "intent" ? part.intent.capability : part.type,
  );
}

describe("clearMug", () => {
  test("chains pickUp directly into putDown with default right hand when no walk is supplied", () => {
    const chain = clearMug(
      AutoMovieMotionHumanChain.subject("barista"),
      {
        mug: "cup-1",
        handle: "ear",
        deposit: { type: "mark", to: { x: 0.4, y: 0.9, z: 0.2 } },
      },
      "mug-placed",
    );
    assert.deepEqual(capabilities(chain.node), ["pickUp", "putDown"]);
    assert.ok(chain.node.type === "sequence", "the chain is one sequence");
    const pickUp = chain.node.parts[0]!;
    const putDown = chain.node.parts[1]!;
    assert.ok(
      pickUp.type === "intent" && putDown.type === "intent",
      "pickUp and putDown are intents",
    );
    const pickPlaying = pickUp.intent.parameters?.playing as IAutoMovieMotionHumanPlaying<{
      prop: string;
      handle: string;
      hand: string;
    }>;
    assert.deepEqual(pickPlaying.params, { prop: "cup-1", handle: "ear", hand: "right" });
    assert.equal(putDown.intent.anchor, "mug-placed");
  });

  test("inserts a walk step between pickUp and putDown and honours an explicit left hand", () => {
    const chain = clearMug(AutoMovieMotionHumanChain.subject("barista"), {
      mug: "cup-2",
      handle: "rim",
      hand: "left",
      walk: { to: { x: 1.5, y: 0, z: 0.5 } },
      deposit: { type: "mark", to: { x: 1.8, y: 0.85, z: 0.5 } },
    });
    assert.deepEqual(capabilities(chain.node), ["pickUp", "walk", "putDown"]);
    assert.ok(chain.node.type === "sequence", "the chain is one sequence");
    const pickUp = chain.node.parts[0]!;
    const putDown = chain.node.parts[2]!;
    assert.ok(
      pickUp.type === "intent" && putDown.type === "intent",
      "pickUp and putDown are intents",
    );
    const pickPlaying = pickUp.intent.parameters?.playing as IAutoMovieMotionHumanPlaying<{
      hand: string;
    }>;
    assert.equal(pickPlaying.params.hand, "left");
    assert.equal(putDown.intent.anchor, undefined);
  });
});
