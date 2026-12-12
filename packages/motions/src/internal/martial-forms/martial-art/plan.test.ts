import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMartialArtQuantity } from "../readMartialArtQuantity";
import { plan } from "./plan";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("martial-art plan", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("sinks the horse stance by the performer's drawn share of thigh length over the hold window and returns cleanly", () => {
    const context = motionActionContext(body, { kind: "horseStance" as const, hold: 1.0 });
    const horse: NonNullable<ReturnType<typeof plan>["value"]>["plan"] = requireMotionValue(plan(context)).plan;
    // prepare=0.6, hold=1.0, retract=0.6 -> 2.2 s.
    assert.ok(nclose(horse.end, 2.2, 1e-9));
    // The sink is this performer's draw in the novice-to-elite band.
    const share: number = readMartialArtQuantity(context, "horseSink").value;
    const mid = horse.posture(1.1);
    assert.ok(
      nclose(
        context.entry.posture.root.y - mid.root.y,
        share * body.measure.thigh,
        1e-9,
      ),
    );
    assert.ok(nclose(horse.posture(0).root.y, context.entry.posture.root.y, 1e-12));
    assert.ok(nclose(horse.posture(2.2).root.y, context.entry.posture.root.y, 1e-12));
  });

  test("stages chokuZuki punch cycles and refuses non-integer counts or negative holds", () => {
    const context = motionActionContext(body, { kind: "chokuZuki" as const, count: 2 });
    const zuki: NonNullable<ReturnType<typeof plan>["value"]>["plan"] = requireMotionValue(plan(context)).plan;
    // prepare=0.6 + (2*2 + 1) punches of this performer's drawn time + retract=0.6.
    const punch: number = readMartialArtQuantity(context, "punch").value;
    assert.ok(nclose(zuki.end, 0.6 + 5 * punch + 0.6, 1e-9));

    assert.equal(readMotionFinding(plan(motionActionContext(body, { kind: "chokuZuki" as const, count: 0.4 }))).axis, "count");
    assert.equal(readMotionFinding(plan(motionActionContext(body, { kind: "horseStance" as const, hold: -0.2 }))).axis, "hold");
  });
});
