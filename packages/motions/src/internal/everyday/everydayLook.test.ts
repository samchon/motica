import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanLook, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { everydayLook } from "./everydayLook";

describe("everydayLook", () => {
  test("plans an overlayable orienting turn with a full-span cut and deliberate gait blends", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayLook(
      motionActionContext<IAutoMovieMotionHumanLook.IParams>(body, {
        target: { kind: "point", frame: "world", at: { x: 1.5, y: 1.6, z: 1.5 } },
        duration: 1.2,
      }),
    ));

    assert.ok(Math.abs(prepared.end - 1.2) <= 1e-9);
    assert.equal(prepared.overlay, true);
    assert.deepEqual(prepared.interrupts.any, [
      { window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 },
    ]);
    for (const gait of ["walk", "run"] as const)
      assert.deepEqual(prepared.interrupts[gait], [
        {
          window: { start: 0, end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ]);
    assert.ok(prepared.contacts.some((c) => c.part === "leftFoot" && c.kind === "plant"));
    assert.ok(prepared.contacts.some((c) => c.part === "rightFoot" && c.kind === "plant"));
  });
});
