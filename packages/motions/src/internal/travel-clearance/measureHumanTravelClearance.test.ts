import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { measureHumanTravelClearance } from "./measureHumanTravelClearance";
import { prepareHumanTravelDisc } from "./prepareHumanTravelDisc";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanTravelClearance } from "./IHumanTravelClearance";

test("a closest passing point between frame ticks supplies the clearance witness", () => {
  const step: number = 1 / 60;
  const radius: number = 0.35;
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const disc = prepareHumanTravelDisc("pillar", radius, (): IAutoMovieVector3 => origin);
  for (const length of [0.6999, 0.7001]) {
    const root = (t: number): IAutoMovieVector3 => ({ x: 2 * (t - step / 2), y: 0, z: length });
    assert.ok([0, step].every((t) => disc.distance(root(t), t) > radius));
    const witness: IHumanTravelClearance | undefined = requireMotionValue(measureHumanTravelClearance(root, 0, step, step, [disc], radius));
    assert.ok(witness !== undefined);
    assert.equal(witness.time, step / 2);
    assert.deepEqual(witness.point, { x: 0, y: 0, z: length });
    assert.ok(Math.abs(witness.gap - (length - 2 * radius)) < 1e-12);
  }
});

test("moving players use a common clock for the closest relative position", () => {
  const end: number = 0.05;
  const peer = prepareHumanTravelDisc("peer", 0.35, (t): IAutoMovieVector3 => ({ x: -t, y: 0, z: 0 }));
  const root = (t: number): IAutoMovieVector3 => ({ x: t - end, y: 0, z: 0.6999 });
  const witness: IHumanTravelClearance | undefined = requireMotionValue(measureHumanTravelClearance(root, 0, end, end, [peer], 0.35));
  assert.ok(witness !== undefined);
  assert.ok(Math.abs(witness.time - end / 2) < 1e-12);
  assert.ok(witness.gap < 0);
});

test("a route corner inside a step cannot hide behind clear interval endpoints", () => {
  const pillar = prepareHumanTravelDisc("pillar", 0.35, () => ({ x: 0, y: 0, z: 0 }));
  const corner: number = 0.005;
  const end: number = 2 * corner;
  const root = (t: number): IAutoMovieVector3 => ({
    x: 0,
    y: 0,
    z: 0.6 + 30 * Math.abs(t - corner),
  });
  assert.ok([0, end].every((t: number): boolean => pillar.distance(root(t), t) > 0.35));
  const witness: IHumanTravelClearance | undefined = requireMotionValue(measureHumanTravelClearance(root, 0, end, end, [pillar], 0.35, [corner]));
  assert.equal(witness?.time, corner);
  assert.ok(witness !== undefined && witness.gap < 0);
});

test("a moving peer contributes its actual displayed corner to the shared clock", () => {
  const turn: number = 0.005;
  const end: number = 2 * turn;
  const root = (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 });
  const peer = prepareHumanTravelDisc("peer", 0.35, (t: number): IAutoMovieVector3 => ({
    x: 0.6 + 30 * Math.abs(t - turn),
    y: 0,
    z: 0,
  }), [turn]);
  assert.ok([0, end].every((t: number): boolean => peer.distance(root(), t) > 0.35));
  const witness: IHumanTravelClearance | undefined = requireMotionValue(measureHumanTravelClearance(root, 0, end, end, [peer], 0.35));
  assert.equal(witness?.time, turn);
  assert.equal(witness?.obstacle.subject, "peer");
  assert.ok(witness !== undefined && Math.abs(witness.gap + 0.1) < 1e-12);
});
