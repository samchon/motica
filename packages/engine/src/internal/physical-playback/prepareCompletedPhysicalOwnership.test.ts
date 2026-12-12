import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMoviePhysicalOwnershipEvent } from "@automovie/interface";

import { prepareCompletedPhysicalOwnership } from "./prepareCompletedPhysicalOwnership";

// The ownership contract's cases run over this reader at the contract's
// owner, `prepareSamplePhysicalOwnership.test.ts`.
describe("prepareCompletedPhysicalOwnership", () => {
  it("keeps its snapshot when a transition is appended after preparation", () => {
    const events = [transition(0, "authored")];
    const root = prepareCompletedPhysicalOwnership(events, 1)("actor", "root");
    events.push(transition(0.5, "dynamic"));
    assert.equal(root(0.75), "authored");
  });
});

function transition(
  time: number,
  kind: IAutoMoviePhysicalOwnershipEvent["kind"],
): IAutoMoviePhysicalOwnershipEvent {
  return { body: "actor", bone: "root", time, kind };
}
