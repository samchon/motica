import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanKnockdown, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { knockdown } from "./knockdown";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("knockdown", (): void => {
  test("collapses through seated/stroke to supine down/relax with physicalWindow ending at down and no outgoing cuts", async (): Promise<void> => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(knockdown(
      motionActionContext<IAutoMovieMotionHumanKnockdown.IParams>(body, { hold: 1.2 }),
    ));

    assert.equal(prepared.physical, true);
    assert.equal(prepared.decisive, "seated");
    assert.deepEqual(prepared.interrupts, {});
    assert.ok(prepared.accepts?.any !== undefined);

    const seatedTime = prepared.events.find((e) => e.name === "seated")?.time;
    const strokeTime = prepared.events.find((e) => e.name === "stroke")?.time;
    const downTime = prepared.events.find((e) => e.name === "down")?.time;
    const relaxTime = prepared.events.find((e) => e.name === "relax")?.time;
    assert.ok(seatedTime !== undefined && downTime !== undefined);
    assert.equal(seatedTime, strokeTime);
    assert.equal(downTime, relaxTime);
    assert.ok(seatedTime > 0 && downTime > seatedTime);
    assert.ok(Math.abs(prepared.end - (downTime + 1.2)) <= 1e-9);
    assert.deepEqual(prepared.physicalWindow, { start: 0, end: downTime });
  });

  test("refuses negative hold durations on axis 'hold'", async (): Promise<void> => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const result: ReturnType<typeof knockdown> = knockdown(
      motionActionContext<IAutoMovieMotionHumanKnockdown.IParams>(body, { hold: -0.25 }),
    );
    assert.equal(result.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(result), {
      kind: "parameter", axis: "hold", value: -0.25,
    });
  });
});
