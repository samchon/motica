import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordanceTravelRange } from "@automovie/interface";

import type { IArticulationInputLink } from "./IArticulationInputLink";
import { prepareArticulationInputPath } from "./prepareArticulationInputPath";

const range = (minimum: number | null, maximum: number | null): IAutoMovieAffordanceTravelRange.IResult =>
  ({ minimum, maximum }) as IAutoMovieAffordanceTravelRange.IResult;

const free: IArticulationInputLink = { id: "door", range: range(0, 90), leader: undefined, inverse: undefined };

describe("prepareArticulationInputPath", (): void => {
  test("a free degree takes the requested travel inside its range", (): void => {
    const read = prepareArticulationInputPath([free], "door");
    assert.deepEqual(read(45), { success: true, value: { id: "door", travel: 45 } });
    const outside = read(91);
    assert.ok(!outside.success);
    assert.deepEqual(
      outside.errors.map(({ type, id, travel }) => [type, id, travel]),
      [["range", "door", 91]],
    );
  });

  test("an open bound admits any travel on its side", (): void => {
    const open: IArticulationInputLink = { ...free, range: range(null, null) };
    assert.deepEqual(prepareArticulationInputPath([open], "door")(-1e9), { success: true, value: { id: "door", travel: -1e9 } });
  });

  test("a reversible follower inverts to its leader's travel", (): void => {
    const handle: IArticulationInputLink = { id: "handle", range: range(0, 1), leader: "door", inverse: (travel) => travel * 90 };
    const read = prepareArticulationInputPath([handle, free], "handle");
    assert.deepEqual(read(0.5), { success: true, value: { id: "door", travel: 45 } });
    assert.deepEqual(read(1), { success: true, value: { id: "door", travel: 90 } });
  });

  test("a follower without an inverse, or whose inverse fails, is refused", (): void => {
    const oneWay: IArticulationInputLink = { id: "handle", range: range(0, 1), leader: "door", inverse: undefined };
    const locked = prepareArticulationInputPath([oneWay, free], "handle")(0.5);
    assert.ok(!locked.success);
    assert.deepEqual(
      locked.errors.map(({ type, id, travel, leader }) => [type, id, travel, leader]),
      [["follower", "handle", 0.5, "door"]],
    );
    const singular: IArticulationInputLink = { ...oneWay, inverse: () => null };
    const noInverse = prepareArticulationInputPath([singular, free], "handle")(0.5);
    assert.ok(!noInverse.success);
    assert.deepEqual(
      noInverse.errors.map(({ type, id, travel, leader }) => [type, id, travel, leader]),
      [["inverse", "handle", 0.5, "door"]],
    );
  });

  test("an inverted travel outside the leader's range names the leader", (): void => {
    const handle: IArticulationInputLink = { id: "handle", range: range(0, 1), leader: "door", inverse: (travel) => travel * 180 };
    const rejected = prepareArticulationInputPath([handle, free], "handle")(1);
    assert.ok(!rejected.success);
    assert.deepEqual(
      rejected.errors.map(({ type, id, travel, path, value }) => [type, id, travel, path, value]),
      [["range", "door", 180, '$input["handle"]', 1]],
    );
  });

  test("a path that ends on a follower is only a reference", (): void => {
    const handle: IArticulationInputLink = { id: "handle", range: range(0, 1), leader: "door", inverse: (travel) => travel };
    const result = prepareArticulationInputPath([handle], "handle")(0.5);
    assert.ok(!result.success);
    assert.deepEqual(
      result.errors.map(({ type, id, travel }) => [type, id, travel]),
      [["reference", "handle", 0.5]],
    );
  });
});
