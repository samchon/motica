import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieGeometryActorReader, IAutoMovieTransform } from "@automovie/interface";

import type { IPreparedActorSample } from "./IPreparedActorSample";
import { prepareActorSample } from "./prepareActorSample";

const REST: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

// Only the fields the binder reads: shot id, duration and performances,
// the motion list, and the node's id, motion and rest transform.
function actorOf(
  nodeMotion: string | null,
  performances: { node: string; motion: string | null; startOffset: number }[],
  motions: string[],
): IAutoMovieGeometryActorReader.ICompiledActor {
  const node = { id: "hero", motion: nodeMotion, transform: REST };
  const compiled = {
    shot: { id: "s", duration: 4, performances },
    motions: motions.map((id: string) => ({ id })),
  } as unknown as IAutoMovieCompiledShotSource;
  return { compiled, node, model: {} } as unknown as IAutoMovieGeometryActorReader.ICompiledActor;
}

// The motion state is the local time it was read at; the result keeps both.
function bind(actor: IAutoMovieGeometryActorReader.ICompiledActor, slots: number[]): IPreparedActorSample<[number, IAutoMovieTransform]> {
  return prepareActorSample<number, [number, IAutoMovieTransform]>(
    actor,
    slots,
    (): ((t: number) => number) => (t: number): number => t,
    (): number => -1,
    (state: number, transform: IAutoMovieTransform): [number, IAutoMovieTransform] => [state, transform],
  );
}

describe("prepareActorSample", (): void => {
  test("a node without motion holds and keeps its rest transform", (): void => {
    const prepared = bind(actorOf(null, [], []), [-1, -1, -1]);
    assert.equal(prepared.held, true);
    assert.deepEqual(prepared.sample(2, (): (number[] | undefined)[] => []).value, [-1, REST]);
  });

  test("a performance shifts the motion clock and overrides the node motion", (): void => {
    const prepared = bind(actorOf(null, [{ node: "hero", motion: "walk", startOffset: 1.5 }], ["walk"]), [-1, -1, -1]);
    assert.equal(prepared.held, false);
    assert.equal(prepared.sample(3, (): (number[] | undefined)[] => []).value?.[0], 1.5);
    assert.equal(prepared.sample(1, (): (number[] | undefined)[] => []).value?.[0], 0);
  });

  test("animated channels replace the rest transform at their slots", (): void => {
    const prepared = bind(actorOf("walk", [], ["walk"]), [2, -1, 0]);
    const row = (t: number): (number[] | undefined)[] => [[2, 2, 2], undefined, [t, 0, -t]];
    const sampled = prepared.sample(1, row);
    assert.ok(sampled.success);
    const [state, transform] = sampled.value;
    assert.equal(state, 1);
    assert.deepEqual(transform, {
      translation: { x: 1, y: 0, z: -1 },
      rotation: REST.rotation,
      scale: { x: 2, y: 2, z: 2 },
    });
    // An unanimated slot reading undefined keeps the rest channel.
    assert.deepEqual(prepared.sample(1, (): (number[] | undefined)[] => [undefined, undefined, undefined]).value?.[1], REST);
  });

  test("refuses times outside the shot and a missing motion on read", (): void => {
    const prepared = bind(actorOf("walk", [], ["walk"]), [-1, -1, -1]);
    const early = prepared.sample(-0.1, (): (number[] | undefined)[] => []);
    assert.ok(!early.success);
    assert.equal(early.value, null);
    assert.match(early.errors[0]!.reason, /Actor sample time -0.1 is outside shot "s" duration 0..4\./);
    const late = prepared.sample(4.5, (): (number[] | undefined)[] => []);
    assert.ok(!late.success);
    assert.equal(late.value, null);
    assert.match(late.errors[0]!.reason, /outside shot "s"/);
    const missing = bind(actorOf("run", [], ["walk"]), [-1, -1, -1]);
    assert.equal(missing.held, false);
    assert.throws(() => missing.sample(1, (): (number[] | undefined)[] => []), /Actor "hero" references missing motion "run"\./);
  });
});
