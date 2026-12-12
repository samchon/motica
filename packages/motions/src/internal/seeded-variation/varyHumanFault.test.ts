import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { varyHumanFault } from "./varyHumanFault";

const SOURCE: IAutoMovieMotionHumanVariation.IUse["source"] = {
  type: "provisional",
  missing: "unit test",
};

function emptyPart(): IAutoMovieMotionHumanPreparedPart {
  return {
    tracks: [],
    inputs: [],
    events: [],
    contacts: [],
    claims: [],
    defaults: [],
    variations: [],
    holds: [],
    wears: [],
    mounts: [],
    drives: [],
    launches: [],
    cues: [],
    weapons: [],
    limits: [],
    flights: 0,
    forces: [],
  };
}

describe("varyHumanFault", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const discipline: IAutoMovieMotionHumanVariation.IDiscipline = {
    name: "test",
    ranges: [],
    faults: [
      {
        key: "overstride",
        weight: { key: "overstride.weight", novice: 0.5, elite: 0.5, unit: "", source: SOURCE },
        chance: { key: "overstride.chance", novice: 1, elite: 1, unit: "", source: SOURCE },
      },
      {
        key: "never",
        weight: { key: "never.weight", novice: 0.8, elite: 0.8, unit: "", source: SOURCE },
        chance: { key: "never.chance", novice: 0, elite: 0, unit: "", source: SOURCE },
      },
    ],
  };

  test("refuses an undeclared fault key and lists declared keys as alternatives", () => {
    const finding = readMotionFinding(varyHumanFault(context, {
      key: "unknown",
      part: emptyPart(),
      discipline,
    }));
    assert.equal(finding.path, "key");
    assert.ok(finding.feasible?.kind === "alternatives" && finding.feasible.values.includes("overstride"));
  });

  test("refuses a part that carries events, contacts, or non-scalable tracks", () => {
    assert.equal(readMotionFinding(varyHumanFault(context, {
      key: "overstride",
      part: { ...emptyPart(), events: [{ name: "hit", time: 0.5 }] },
      discipline,
    })).path, "part");
  });

  test("scales joint track weights by the sampled fault strength and drops tracks when chance is zero", () => {
    const angles = prepareHumanCurve({
      type: "vector",
      keys: [{ type: "stop", time: 0, value: { x: 10, y: 0, z: 0 } }],
    });
    const weighted = prepareHumanCurve({
      type: "scalar",
      keys: [{ type: "stop", time: 0, value: 0.8 }],
    });
    const part: IAutoMovieMotionHumanPreparedPart = {
      ...emptyPart(),
      tracks: [
        { type: "joint", bone: "spine", start: 0, end: 1, angles, blend: "add" },
        { type: "joint", bone: "chest", start: 0, end: 1, angles, blend: "add", weight: weighted },
      ],
    };

    const applied = requireMotionValue(varyHumanFault(context, { key: "overstride", part, discipline }));
    assert.equal(applied.tracks.length, 2);
    // Unweighted track receives constant weight curve of 0.5; pre-weighted 0.8 scales to 0.4.
    assert.ok(Math.abs(applied.tracks[0]!.weight!.coefficients[0]! - 0.5) < 1e-12);
    assert.ok(Math.abs(applied.tracks[1]!.weight!.coefficients[0]! - 0.4) < 1e-12);

    const suppressed = requireMotionValue(varyHumanFault(context, { key: "never", part, discipline }));
    assert.deepEqual(suppressed.tracks, []);
    assert.deepEqual(suppressed.inputs, []);
  });
});
