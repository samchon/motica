import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { ankleCrossFixture } from "../test/motions/fixtures/ankleCrossFixture";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { seatedTransitionsCrossAnkleOverKnee } from "./seatedTransitionsCrossAnkleOverKnee";
import { seatedTransitionsSit } from "./seatedTransitionsSit";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("seatedTransitionsCrossAnkleOverKnee", () => {
  function crossing(hold: number, name: "m-average" | "f-average" = "m-average") {
    const fixture = ankleCrossFixture(name);
    const sitting = motionActionContext(fixture.body, { seat: fixture.seat, back: "slump" as const });
    const sat: IAutoMovieMotionHumanPrepared = requireMotionValue(seatedTransitionsSit(sitting));
    assert.ok(sat.ends?.kind === "seated");
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(fixture.body, sat)(sat.end - 1e-6, [], undefined, sitting.entry.posture);
    return motionActionContext(
      fixture.body,
      { hold },
      { base: sat.ends, posture, supports: sat.contacts.filter(({ end }) => end === 1), tempo: 1.25 },
    );
  }

  test.each(["m-average", "f-average"] as const)("bears the crossing ankle on the other thigh from the %s popliteal chair, then returns the foot before a cut", (name) => {
    const cross = crossing(0.5, name);
    const crossed: IAutoMovieMotionHumanPrepared = requireMotionValue(seatedTransitionsCrossAnkleOverKnee(cross));
    // The lift takes 0.85 s at tempo 1, slowed by 1.25; the return mirrors it after the hold.
    const contact: number = 0.85 * 1.25;
    const release: number = contact + 0.5;
    assert.ok(nclose(crossed.end, release + contact));
    assert.equal(crossed.ends, cross.entry.base);
    assert.equal(crossed.decisive, "ankleContact");
    assert.deepEqual(crossed.events.map(({ name }) => name), ["ankleContact", "ankleRelease", "footDown"]);
    assert.ok(nclose(crossed.events[0]!.time, contact));
    assert.ok(nclose(crossed.events[1]!.time, release));
    assert.ok(nclose(crossed.events[2]!.time, crossed.end));
    const bearing = crossed.contacts.find(({ kind, part }) => kind === "bear" && part === "rightFoot");
    assert.ok(bearing?.support.kind === "person" && bearing.support.bone === "leftUpperLeg");
    assert.ok(nclose(bearing.start * crossed.end, contact));
    assert.ok(nclose(bearing.end * crossed.end, release));
    for (const part of ["seat", "leftFoot"] as const) {
      const kept = crossed.contacts.filter((window) => window.part === part);
      assert.equal(kept.length, 1, part);
      assert.ok(kept[0]?.start === 0 && kept[0].end === 1, part);
    }
    assert.ok(
      crossed.contacts.some(
        ({ part, kind, end, support }) => part === "rightFoot" && kind === "plant" && end === 1 && support.kind === "ground",
      ),
    );
    assert.equal(crossed.accepts?.sit?.[0]?.window.start, "seated");
    assert.equal(crossed.interrupts.rise?.[0]?.window.start, "footDown");
  });

  test("refuses a negative hold", () => {
    assert.equal(
      readMotionFinding(seatedTransitionsCrossAnkleOverKnee(crossing(-0.01))).path,
      "seconds",
    );
  });
});
