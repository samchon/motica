import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieVector3 } from "@automovie/interface";

import type { IShotObjects } from "./IShotObjects";
import { planSelector } from "./planSelector";

const NONE: ReadonlyMap<string, IAutoMovieCompiledShotSource> = new Map();
const AT: IAutoMovieVector3 = { x: 1, y: 2, z: 3 };

describe("planSelector", (): void => {
  test("plans a point selector with no channels", (): void => {
    const result = planSelector({ kind: "point", position: AT }, null, NONE, undefined);
    assert.ok(result.success);
    const plan = result.value;
    assert.equal(plan.objects, undefined);
    assert.deepEqual(plan.keys, []);
    assert.equal(plan.bind([])(0, () => []).value, AT);
  });

  test("plans a landmark selector at the landmark's position", (): void => {
    const world = { landmarks: [{ id: "gate", position: AT }] } as unknown as Parameters<typeof planSelector>[1];
    const result = planSelector({ kind: "landmark", landmark: "gate" }, world, NONE, undefined);
    assert.ok(result.success);
    const plan = result.value;
    assert.deepEqual(plan.keys, []);
    assert.equal(plan.bind([])(0, () => []).value, AT);
  });

  test("refuses a missing landmark at planning", (): void => {
    const result = planSelector({ kind: "landmark", landmark: "gate" }, null, NONE, undefined);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(
      result.errors[0]!.reason,
      /Landmark "gate" does not exist\. Inspect current world landmarks\./,
    );
  });

  test("plans an actor selector over its shot's objects and node transform channels", (): void => {
    // Only the shot id, models and nodes the search reads.
    const compiled = {
      shot: { id: "shot" },
      models: [{ id: "m" }],
      scene: { nodes: [{ id: "hero", model: "m" }] },
    } as unknown as IAutoMovieCompiledShotSource;
    const objects: IShotObjects = { keys: [], project: () => () => [] };
    const seen: IAutoMovieCompiledShotSource[] = [];
    const result = planSelector({ kind: "actor", actor: "hero" }, null, new Map([["shot", compiled]]), undefined, (shot) => {
      seen.push(shot);
      return objects;
    });
    assert.ok(result.success);
    const plan = result.value;
    assert.deepEqual(seen, [compiled]);
    assert.equal(plan.objects, objects);
    assert.deepEqual(plan.keys, ["node:hero:translation", "node:hero:rotation", "node:hero:scale"]);
  });
});
