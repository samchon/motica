import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IChosen } from "./IChosen";
import { choose } from "./choose";
import { entered } from "./entered";

describe("human-reach-stance choose", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const entryStance = entered(context.entry.posture);

  test("returns null stance immediately when the entry posture already satisfies reaches", () => {
    let probed: number = 0;
    const chosen: IChosen<string> = requireMotionValue(choose(context, "right", {
      lower: { x: 0, y: 0.5, z: 0.4 },
      nearer: [0.5],
      entry: { stance: entryStance, result: "ok" },
      probe: () => {
        probed++;
        return "probed";
      },
      toward: () => ({ x: 0, y: 0.5, z: 0.4 }),
      reaches: (r) => r === "ok",
    }));
    assert.equal(chosen.stance, null);
    assert.equal(chosen.tested, "ok");
    assert.equal(probed, 0);
  });

  test("stops at the first lowered candidate that satisfies reaches without turning or stepping", () => {
    const probes: number[] = [];
    const chosen: IChosen<boolean> = requireMotionValue(choose(context, "right", {
      lower: { x: -0.2, y: 0.25, z: 0.35 },
      nearer: [0.55, 0.45],
      entry: { stance: entryStance, result: false },
      probe: (stance) => {
        probes.push(stance.posture.root.y);
        return true;
      },
      toward: () => ({ x: -0.2, y: 0.25, z: 0.35 }),
      reaches: (r) => r,
    }));
    assert.equal(probes.length, 1);
    assert.equal(chosen.tested, true);
    assert.ok(chosen.stance !== null);
    assert.ok(chosen.stance.posture.root.y < context.entry.posture.root.y);
  });

  test("falls through lowering to turning when lowering probes stay false and turning succeeds", () => {
    let calls: number = 0;
    const chosen: IChosen<boolean> = requireMotionValue(choose(context, "right", {
      lower: { x: -0.2, y: 0.25, z: 0.35 },
      nearer: [0.5],
      entry: { stance: entryStance, result: false },
      probe: () => {
        calls++;
        return calls === 2;
      },
      toward: () => ({ x: -0.6, y: 0.9, z: -0.3 }),
      reaches: (r) => r,
    }));
    assert.equal(calls, 2);
    assert.equal(chosen.tested, true);
    assert.ok(chosen.stance !== null);
  });
});
