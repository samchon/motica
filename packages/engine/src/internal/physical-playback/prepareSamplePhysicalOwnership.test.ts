import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMoviePhysicalOwnershipEvent } from "@automovie/interface";

import { prepareCompletedPhysicalOwnership } from "./prepareCompletedPhysicalOwnership";
import { prepareSamplePhysicalOwnership } from "./prepareSamplePhysicalOwnership";

// The sample reader's type is the ownership contract; the completed reader
// returns the same reader over an indexed snapshot, so each contract case
// runs once over both.
describe.each([
  ["prepareSamplePhysicalOwnership", prepareSamplePhysicalOwnership],
  ["prepareCompletedPhysicalOwnership", prepareCompletedPhysicalOwnership],
] as const)("%s", (_: string, prepare: typeof prepareSamplePhysicalOwnership) => {
  it("uses the last-listed transition for ties and overlapping producer rows", () => {
    const events = [
      transition(0, "authored"),
      transition(0.5, "return"),
      transition(0.5, "dynamic"),
      transition(0.9, "authored"),
      transition(0.7, "return"),
      { ...transition(0, "dynamic"), bone: "child" },
    ];
    const read = prepare(events, 1);
    const root = read("actor", "root");
    assert.deepEqual([1, 0.49, 0.5, 0.699, 0.7].map(root), [
      "return", "authored", "dynamic", "dynamic", "return",
    ]);
    assert.equal(read("actor", "child")(1), "dynamic");
  });

  it("refuses samples outside the film and missing prior authority at admitted times", () => {
    const read = prepare([transition(0.5, "dynamic")], 1);
    const root = read("actor", "root");
    for (const t of [-0.01, 1.01])
      assert.throws(() => root(t), /Physics ownership read outside completed film/);
    assert.throws(() => root(0.49), /Physics ownership segment missing: actor\/root/);
    assert.throws(
      () => read("actor", "child")(0.5),
      /Physics ownership segment missing: actor\/child/,
    );
    assert.equal(root(0.5), "dynamic");
  });
});

describe("prepareSamplePhysicalOwnership", () => {
  it("reads a transition a live run appends after preparation", () => {
    const events = [transition(0, "authored")];
    const root = prepareSamplePhysicalOwnership(events, 1)("actor", "root");
    events.push(transition(0.5, "dynamic"));
    assert.equal(root(0.75), "dynamic");
  });
});

function transition(
  time: number,
  kind: IAutoMoviePhysicalOwnershipEvent["kind"],
): IAutoMoviePhysicalOwnershipEvent {
  return { body: "actor", bone: "root", time, kind };
}
