import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRealizeShotContractProps } from "@automovie/interface";

import { createShotContractSubjectReader } from "./createShotContractSubjectReader";

const node = (id: string, x: number): object => ({
  id,
  model: null,
  motion: null,
  pose: null,
  transform: {
    translation: { x, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  },
});

const track = (id: string, values: number[]): object => ({
  channel: { kind: "node", node: id, path: "translation" },
  times: [0, 2],
  values,
  interpolation: "linear",
});

// A rigless cart slides from x = 0 to x = 2 over two seconds; a post stays put.
const reader = (tracks: object[]) =>
  createShotContractSubjectReader({
    compiled: {
      scene: { nodes: [node("cart", 5), node("post", 7)] },
      shot: { performances: [], objectMotions: [{ id: "objects", duration: 2, tracks }] },
      motions: [],
    },
  } as unknown as IAutoMovieRealizeShotContractProps);

describe("createShotContractSubjectReader", (): void => {
  test("a node reads its object translation track and an untracked node its placement", (): void => {
    const read = reader([track("cart", [0, 0, 0, 2, 0, 0])]);
    const cart = read.prepareSpatial({ kind: "node", id: "cart" });
    const post = read.prepareSpatial({ kind: "node", id: "post" });
    assert.ok(cart.success && post.success);
    assert.deepEqual(cart.value(1), { x: 1, y: 0, z: 0 });
    assert.deepEqual(cart.value(2), { x: 2, y: 0, z: 0 });
    assert.deepEqual(post.value(1), { x: 7, y: 0, z: 0 });
  });

  test("a pair projects both nodes' channels at one time", (): void => {
    const pair = reader([track("cart", [0, 0, 0, 2, 0, 0])]).prepareSpatialPair(
      { kind: "node", id: "cart" },
      { kind: "node", id: "post" },
    );
    assert.ok(pair.success);
    assert.deepEqual(pair.value(0.5), {
      from: { x: 0.5, y: 0, z: 0 },
      to: { x: 7, y: 0, z: 0 },
    });
  });

  test("a malformed object track refuses only the subject that reads it", (): void => {
    const read = reader([track("cart", [0, 0, 0, 2, 0, 0]), track("cart", [0, 0, 0, 1, 0, 0])]);
    const point = read.prepareSpatial({ kind: "point", position: { x: 1, y: 2, z: 3 } });
    assert.ok(point.success);
    assert.deepEqual(point.value(0), { x: 1, y: 2, z: 3 });
    const cart = read.prepareSpatial({ kind: "node", id: "cart" });
    assert.ok(!cart.success);
    assert.equal(cart.value, null);
    assert.equal(cart.errors.length, 1);
    assert.equal(cart.errors[0]!.path, "$shot.compiled.shot.objectMotions[0].tracks[1].channel");
    assert.match(cart.errors[0]!.reason, /duplicate track channel/);
  });

  test("an absent node is refused when its reader is prepared", (): void => {
    const missing = reader([]).prepareSpatial({ kind: "node", id: "ghost" });
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.deepEqual(
      missing.errors.map(({ path, value, reason }) => [path, value, reason]),
      [["$shot.compiled.scene.nodes", "ghost", 'node "ghost" is absent']],
    );
  });

  test("a missing distance pair retains both source findings", (): void => {
    const missing = reader([]).prepareSpatialPair(
      { kind: "node", id: "ghost" },
      { kind: "landmark", id: "missing" },
    );
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.deepEqual(
      missing.errors.map(({ path, value, reason }) => [path, value, reason]),
      [
        ["$shot.compiled.scene.nodes", "ghost", 'node "ghost" is absent'],
        ["$shot.world.landmarks", "missing", 'landmark "missing" is absent'],
      ],
    );
  });

  test("unexpected clip access errors retain their identity", (): void => {
    const error: Error = new Error("unreadable compiled artifact");
    assert.throws(() => reader([{
      get channel(): never {
        throw error;
      },
    }]), (received: unknown): boolean => received === error);
  });
});
