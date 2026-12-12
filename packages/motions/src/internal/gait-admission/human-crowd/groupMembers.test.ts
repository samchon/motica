import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieMotionHumanEnsemble } from "@automovie/interface";
import { requireMotionValue } from "../../test/motions/requireMotionValue";


import { groupMembers } from "./groupMembers";

describe("groupMembers", () => {
  const members: readonly IAutoMovieMotionHumanEnsemble.IMember[] = [0, 1, 2, 3, 4].map(member);

  it("indexes each group in authored order without assigning an omitted member", () => {
    const indexed = requireMotionValue(groupMembers(members, [
      { index: 0, members: [1, 0] },
      { index: 1, members: [3, 4] },
    ]));

    assert.deepEqual(indexed.get(0)?.map(({ subject }) => subject), ["cast.1", "cast.0"]);
    assert.equal(indexed.get(0), indexed.get(1));
    assert.equal(indexed.has(2), false);
    assert.deepEqual(indexed.get(3)?.map(({ subject }) => subject), ["cast.3", "cast.4"]);
    assert.equal(indexed.get(3), indexed.get(4));
  });

  it("refuses duplicate assignments and unknown indices on the declaring group", () => {
    const missing = groupMembers(members, [{ index: 0, members: [0, 5] }]);
    assert.ok(!missing.success && missing.value === null);
    assert.deepEqual(
      [missing.errors[0]?.kind, missing.errors[0]?.axis, missing.errors[0]?.value],
      ["parameter", "groups[0].members", 5],
    );
    const duplicate = groupMembers(members, [
      { index: 0, members: [0, 1] },
      { index: 1, members: [1, 2] },
    ]);
    assert.ok(!duplicate.success && duplicate.value !== null);
    assert.deepEqual(
      [duplicate.errors[0]?.kind, duplicate.errors[0]?.axis, duplicate.errors[0]?.value],
      ["parameter", "groups[1].members", 1],
    );
    assert.deepEqual([...duplicate.value.keys()], [0, 1]);
  });

  it("reports the minimum size of an authored walking group", () => {
    const short = groupMembers(members, [{ index: 0, members: [2] }]);
    assert.ok(!short.success && short.value === null);
    assert.deepEqual(
      [short.errors[0]?.kind, short.errors[0]?.axis, short.errors[0]?.feasible],
      ["parameter", "groups[0].members", { kind: "range", minimum: 2, maximum: 5, unit: "members" }],
    );
  });
});

function member(index: number): IAutoMovieMotionHumanEnsemble.IMember {
  const subject = `cast.${index}`;
  return {
    index,
    subject,
    role: null,
    get body(): never {
      throw new Error("Membership lookup does not need prepared anatomy");
    },
    pool: 0,
    attributes: {},
    proficiency: { type: "level", level: "trained" },
    place: { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    slot: null,
    detail: "full",
    prop(name: string): string {
      return `${subject}.${name}`;
    },
  };
}
