import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { seatedTransitionsSit } from "./seatedTransitionsSit";
import { seatedTransitionsSeatedHeelBounce } from "./seatedTransitionsSeatedHeelBounce";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("seatedTransitionsSeatedHeelBounce", () => {
  async function seated() {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {
      seat: {
        at: {
          x: 0,
          y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
          z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
        },
        yaw: 0,
        depth: 0.45,
      },
    });
    const sit: IAutoMovieMotionHumanPrepared = requireMotionValue(seatedTransitionsSit(entry));
    assert.ok(sit.ends?.kind === "seated");
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(sit.end - 1e-6, [], undefined, entry.entry.posture);
    return { body, seated: { posture, base: sit.ends, supports: sit.contacts.filter(({ end }) => end === 1) } };
  }

  test("keeps three beats at their cadence on the tempo, the bouncing ball and the other supports bearing", async () => {
    const { body, seated: entry } = await seated();
    const heel = motionActionContext(body, { side: "left", count: 3, cadence: 5, amplitude: 6 } as const, { ...entry, tempo: 1.25 });
    const bounced: IAutoMovieMotionHumanPrepared = requireMotionValue(seatedTransitionsSeatedHeelBounce(heel));
    assert.equal(bounced.ends, heel.entry.base);
    assert.equal(bounced.decisive, "heelDown");
    // Three beats at 5 per second, slowed by the 1.25 tempo: 0.6 s, the peak a sixth in.
    assert.ok(nclose(bounced.end, 0.6));
    assert.deepEqual(bounced.events.map(({ name }) => name), ["heelPeak", "heelDown"]);
    assert.ok(nclose(bounced.events[0]!.time, 0.1));
    assert.ok(nclose(bounced.events[1]!.time, 0.6));
    const ball = bounced.contacts.find(({ part, socket }) => part === "leftFoot" && socket === "ball");
    assert.ok(ball?.start === 0 && ball.end === 1);
    for (const part of ["seat", "rightFoot"] as const) {
      const kept = bounced.contacts.find((window) => window.part === part);
      assert.ok(kept?.start === 0 && kept.end === 1, part);
    }
    assert.equal(bounced.interrupts.rise?.[0]?.window.start, "heelDown");
  });
});
