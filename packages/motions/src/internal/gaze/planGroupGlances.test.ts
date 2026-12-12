import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanGaze,
  IAutoMovieRandom,
} from "@automovie/interface";

import { planGroupGlances } from "./planGroupGlances";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

type Group = IAutoMovieMotionHumanConversation.IGroupGaze;
type Turn = IAutoMovieMotionHumanConversation.IGroupTurn;
type Glance = IAutoMovieMotionHumanGaze.ILayer;

describe("planGroupGlances", () => {
  const turns: readonly Turn[] = [
    { speaker: "a", addressee: "b", start: 0.5, end: 1.5 },
    { speaker: "a", addressee: "c", start: 1.5, end: 2.5 },
    { speaker: "b", addressee: "a", start: 3, end: 4 },
  ];
  const seeded: IAutoMovieRandom = AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed("group-conversation"),
  );
  // At this draw both role means give a dwell longer than the one-second
  // spans, so each turn is one glance on the turn's own boundaries.
  const props: Group = {
    subject: "a",
    participants: ["a", "b", "c"],
    turns,
    eyes: 1.6,
    random: { ...seeded, float: (): number => 0.75 },
  };

  test("turns each listener to the speaker and the speaker to the addressee, on the turns' own boundaries", () => {
    for (const [subject, expected] of [
      ["a", ["b", "c", "b"]],
      ["b", ["a", "a", "a"]],
      ["c", ["a", "a", "b"]],
    ] as const) {
      const glances: Glance[] = requireMotionValue(planGroupGlances({ ...props, subject }));
      assert.equal(glances.length, 3, subject);
      for (const [i, glance] of glances.entries()) {
        assert.deepEqual(
          glance.target,
          { kind: "person", subject: expected[i]!, region: "face" },
          `${subject}'s turn ${i + 1}`,
        );
        assert.ok(
          nclose(glance.start, turns[i]!.start, 1e-12) &&
            glance.end !== undefined &&
            nclose(glance.end, turns[i]!.end, 1e-12),
          `${subject}'s turn ${i + 1} boundaries`,
        );
      }
    }
  });

  test("replays an anchored reply's clock, recruitment and targets whatever turns precede it", () => {
    const reply: Turn = { ...turns[2]!, anchor: "reply", end: 30 };
    const isolated: Glance[] = requireMotionValue(planGroupGlances({ ...props, turns: [reply], random: seeded }));
    const preceded: Glance[] = requireMotionValue(planGroupGlances({
      ...props,
      turns: [turns[0]!, reply],
      random: seeded,
    })).filter((glance: Glance): boolean => glance.start >= 3);
    assert.ok(isolated.length > 1);
    assert.equal(preceded.length, isolated.length);
    for (const [i, glance] of isolated.entries()) {
      const replay: Glance = preceded[i]!;
      assert.ok(nclose(replay.start, glance.start, 1e-12), `glance ${i + 1} start`);
      if (glance.end === undefined) assert.equal(replay.end, undefined);
      else assert.ok(replay.end !== undefined && nclose(replay.end, glance.end, 1e-12), `glance ${i + 1} end`);
      assert.deepEqual(replay.with, glance.with);
      if (glance.target.kind === "point" && replay.target.kind === "point") {
        assert.equal(replay.target.frame, glance.target.frame);
        assert.ok(vclose(replay.target.at, glance.target.at, 1e-12), `aversion ${i + 1}`);
      } else assert.deepEqual(replay.target, glance.target);
    }
  });

  test("refuses unknown members, duplicate or empty ids, self-addressed, misordered or unbounded turns and reused anchors", () => {
    for (const [kind, axis, patch] of [
      ["participant", "subject", { subject: "absent" }],
      ["parameter", "participants", { participants: ["a", "b", "b"] }],
      ["parameter", "participants", { participants: ["a", "b", ""] }],
      ["parameter", "eyes", { eyes: 0 }],
      ["participant", "turns.speaker", { turns: [{ ...turns[0]!, speaker: "absent" }] }],
      ["participant", "turns.addressee", { turns: [{ ...turns[0]!, addressee: "absent" }] }],
      ["parameter", "turns.addressee", { turns: [{ ...turns[0]!, addressee: "a" }] }],
      ["parameter", "turns.start", { turns: [{ ...turns[0]!, start: -0.1 }] }],
      ["parameter", "turns.start", { turns: [turns[0]!, { ...turns[1]!, start: 1.49 }] }],
      ["parameter", "turns.end", { turns: [{ ...turns[0]!, end: 0.5 }] }],
      ["parameter", "turns.end", { turns: [{ ...turns[0]!, end: Infinity }] }],
      [
        "parameter",
        "turns.anchor",
        { turns: turns.slice(0, 2).map((turn: Turn): Turn => ({ ...turn, anchor: "same" })) },
      ],
    ] satisfies readonly [string, string, Partial<Group>][]) {
      const finding = readMotionFinding(planGroupGlances({ ...props, ...patch }));
      assert.deepEqual([finding.kind, finding.path], [kind, axis], axis);
    }
  });
});
