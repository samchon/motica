import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource } from "@automovie/interface";

import { findCompiledActor } from "./findCompiledActor";

// Only the shot id, models and nodes the search reads; every node uses model "m".
function shot(id: string, nodes: string[]): IAutoMovieCompiledShotSource {
  return {
    shot: { id },
    models: [{ id: "m" }],
    scene: { nodes: nodes.map((node: string) => ({ id: node, model: "m" })) },
  } as unknown as IAutoMovieCompiledShotSource;
}

const one: IAutoMovieCompiledShotSource = shot("one", ["hero", "guard"]);
const two: IAutoMovieCompiledShotSource = shot("two", ["hero"]);
const shots: ReadonlyMap<string, IAutoMovieCompiledShotSource> = new Map([
  ["one", one],
  ["two", two],
]);

describe("findCompiledActor", (): void => {
  test("finds the only shot staging an actor", (): void => {
    const found = findCompiledActor(shots, "guard");
    assert.ok(found.success);
    const actor = found.value;
    assert.equal(actor.compiled, one);
    assert.equal(actor.node, one.scene.nodes[1]);
    assert.equal(actor.model, one.models[0]);
  });

  test("uses the supplied shot for an actor staged in several", (): void => {
    assert.equal(findCompiledActor(shots, "hero", "two").value?.compiled, two);
  });

  test("refuses an actor staged in several shots without a shot id", (): void => {
    refuses(findCompiledActor(shots, "hero"), /Actor "hero" appears in multiple compiled shots \(one, two\)\./);
  });

  test("refuses an actor missing from every shot or from the named shot", (): void => {
    refuses(findCompiledActor(shots, "ghost"), /Actor "ghost" does not exist in current compiled scenes\./);
    refuses(findCompiledActor(shots, "guard", "two"), /Actor "guard" does not exist in shot "two" in current compiled scenes\./);
    refuses(findCompiledActor(shots, "hero", "three"), /Actor "hero" does not exist in shot "three" in current compiled scenes\./);
  });
});

function refuses(result: ReturnType<typeof findCompiledActor>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, reason);
}
