import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { bearingCompress } from "./bearingCompress";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BY = { type: "link", entity: "b", link: "rightHand" } as const;

async function scene() {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const posture = motionActionContext(body, {}).entry.posture;
  const context = motionActionContext(body, {}, {
    partners: [{ subject: "b", body, plan: { end: 2, events: [], contacts: [], posture: () => posture } }],
  });
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.5,
    hold: 0.5,
    release: 0.5,
  }));
  const most: number =
    AutoMovieMotionHumanDefaults.number(context, { key: "compress.limit" }).value * body.measure.chestDepth;
  return { body, context, phases, most };
}

test("refuses a depth outside the open band (0, limit x chest depth]", async () => {
  const { context, phases, most } = await scene();
  const props = (depth: number) => ({ phases, site: { type: "site", site: "sternum" } as const, by: BY, start: "contact" as const, end: "release" as const, depth });
  for (const { depth, kind } of [
    { depth: 0, kind: "parameter" },
    { depth: -0.01, kind: "parameter" },
    { depth: most * 1.01, kind: "reach" },
  ]) {
    const failed = bearingCompress(context, props(depth));
    assert.equal(failed.value, null);
    const finding = readMotionFinding(failed);
    assert.equal(finding.kind, kind);
    assert.equal(finding.path, "depth");
  }
  assert.ok(bearingCompress(context, props(most)).success);
});

test("refuses a pressing contact that no placed performer holds", async () => {
  const { context, phases, most } = await scene();
  const expected = createHumanMotionAbort({
    kind: "participant",
    axis: "performer",
    value: "c",
    reason: "the pressing performer is absent",
    fix: "place the performer before planning the contact",
  });
  const failed = bearingCompress({
    ...context,
    performer: (name) => {
      if (name === "c") throw expected;
      return context.performer(name);
    },
  }, {
        phases,
        site: { type: "site", site: "sternum" },
        by: { type: "link", entity: "c", link: "rightHand" },
        start: "contact",
        end: "release",
        depth: most / 2,
  });
  assert.equal(failed.value, null);
  const finding = readMotionFinding(failed);
  assert.equal(finding.kind, expected.kind);
  assert.equal(finding.path, expected.path);
  assert.equal(finding.value, expected.value);
  assert.equal(finding.reason, expected.reason);
  assert.equal(finding.location?.filmTime, context.offset + phases.time("contact"));
});

test("locates an unknown chest site at the first contact without emitting a track", async (): Promise<void> => {
  const { context, phases, most } = await scene();
  const failed: ReturnType<typeof bearingCompress> = bearingCompress({ ...context, offset: 3 }, {
    phases,
    site: { type: "site", site: "absent" },
    by: BY,
    start: "contact",
    end: "release",
    depth: most / 2,
  });
  assert.equal(failed.value, null);
  const finding: IAutoMovieMotionError = readMotionFinding(failed);
  assert.equal(finding.kind, "affordance");
  assert.equal(finding.value, "absent");
  assert.equal(finding.location?.subject, context.subject);
  assert.equal(finding.location?.filmTime, 3 + phases.time("contact"));
});

test("yields the own chest site inward along its surface normal", async () => {
  const { body, context, phases, most } = await scene();
  const part = requireMotionValue(bearingCompress(context, {
    phases,
    site: { type: "site", site: "sternum" },
    by: BY,
    start: "contact",
    end: "release",
    depth: most / 2,
  }));
  const sternum = body.surfaces.regions.sternum;
  assert.equal(part.tracks.length, 1);
  const track = part.tracks[0]!;
  assert.equal(track.type, "compression");
  if (track.type !== "compression") return;
  assert.equal(track.bone, sternum.bone);
  assert.deepEqual(track.point, sternum.point);
  assert.deepEqual(track.inward, AutoMovieEngineVector3.scale(sternum.normal, -1));
  assert.deepEqual(part.inputs, [{ name: track.input, target: BY }]);
});
