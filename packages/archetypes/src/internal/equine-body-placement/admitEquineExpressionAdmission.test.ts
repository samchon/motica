import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { admitEquineExpressionAdmission } from "./admitEquineExpressionAdmission";

describe("admitEquineExpressionAdmission", (): void => {
  const target: AutoMovieArchetypeEquineExpressionCue.Target = { kind: "point", point: { x: 0, y: 1, z: 2 } };

  test("holds every windowed cue and passes over the instant marks", (): void => {
    const cues: AutoMovieArchetypeEquineExpressionCue.Cue[] = [
      { kind: "vocalize", call: "snort", at: 1 },
      { kind: "ear", side: "left", carriage: "back", from: 0, to: 2, ease: 0.5 },
      { kind: "ear", side: "right", carriage: "back", from: 1, to: 3, ease: 0.5 },
      { kind: "twitch", region: "barrel", at: 2 },
      { kind: "attend", target, from: 0, to: 2, ease: 0.5 },
      { kind: "reach", act: "graze", target, gap: 0, from: 2, to: 4, ease: 0.5 },
    ];
    assert.deepEqual(requireArchetypeFixture(admitEquineExpressionAdmission("horse", cues)), [cues[1], cues[2], cues[4], cues[5]]);
  });

  test("refuses a window no longer than twice its ease", (): void => {
    for (const ease of [0, -0.1, 1.01])
      assertArchetypeRefused(
        admitEquineExpressionAdmission("horse", [{ kind: "tail", carriage: "raised", from: 0, to: 2, ease }]),
        { axis: "ease" },
        `ease ${ease}`,
      );
    assert.equal(requireArchetypeFixture(admitEquineExpressionAdmission("horse", [{ kind: "tail", carriage: "raised", from: 0, to: 2, ease: 1 }])).length, 1);
  });

  test("refuses a touching act with a clearance and a sniff without one", (): void => {
    assertArchetypeRefused(admitEquineExpressionAdmission("horse", [{ kind: "reach", act: "drink", target, gap: 0.05, from: 0, to: 2, ease: 0.5 }]), { axis: "gap" });
    assertArchetypeRefused(admitEquineExpressionAdmission("horse", [{ kind: "reach", act: "sniff", target, gap: 0, from: 0, to: 2, ease: 0.5 }]), { axis: "gap" });
    assert.equal(requireArchetypeFixture(admitEquineExpressionAdmission("horse", [{ kind: "reach", act: "sniff", target, gap: 0.05, from: 0, to: 2, ease: 0.5 }])).length, 1);
  });

  test("refuses two cues overlapping on one channel, the head shared by attend, reach and carriage", (): void => {
    assertArchetypeRefused(
      admitEquineExpressionAdmission("horse", [
          { kind: "carriage", carriage: "doze", from: 1, to: 3, ease: 0.5 },
          { kind: "attend", target, from: 0, to: 2, ease: 0.5 },
        ]),
      { axis: "cues", value: "head" },
    );
    assertArchetypeRefused(
      admitEquineExpressionAdmission("horse", [
          { kind: "ear", side: "left", carriage: "back", from: 0, to: 2, ease: 0.5 },
          { kind: "ear", side: "left", carriage: "forward", from: 1.5, to: 3, ease: 0.5 },
        ]),
      { axis: "cues", value: "leftEar" },
    );
    // Back to back on one channel is admitted.
    assert.equal(
      requireArchetypeFixture(admitEquineExpressionAdmission("horse", [
        { kind: "jaw", action: "chew", from: 0, to: 2, ease: 0.5 },
        { kind: "jaw", action: "yawn", from: 2, to: 4, ease: 0.5 },
      ])).length,
      2,
    );
  });
});
