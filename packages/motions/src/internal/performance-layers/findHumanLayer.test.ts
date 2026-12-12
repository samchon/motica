import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPerformanceState } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareBreath } from "../performance-breath/prepareBreath";

import { findHumanLayer } from "./findHumanLayer";

const breath: ReturnType<typeof prepareBreath>["value"] = requireMotionValue(prepareBreath());

test("finds the first anchored window layer with placed cues", () => {
  const unplaced: IAutoMovieMotionHumanPerformanceState.ILayerState = {
    source: { type: "value", layer: breath, anchor: "calm" },
  };
  const placed: IAutoMovieMotionHumanPerformanceState.ILayerState = {
    source: { type: "value", layer: breath, anchor: "calm" },
    cues: [],
  };
  const other: IAutoMovieMotionHumanPerformanceState.ILayerState = {
    source: { type: "value", layer: breath, anchor: "storm" },
    cues: [{ name: "onset", time: 1 }],
  };
  const layered: IAutoMovieMotionHumanPerformanceState.ILayersOf[] = [
    { subject: "a", layers: [unplaced, other] },
    { subject: "b", layers: [placed] },
  ];
  assert.equal(findHumanLayer({ layered }, "calm"), placed);
  assert.equal(findHumanLayer({ layered }, "storm"), other);
  assert.equal(findHumanLayer({ layered }, "rain"), undefined);
});

test("never finds a whole-film layer", () => {
  const layered: IAutoMovieMotionHumanPerformanceState.ILayersOf[] = [
    { subject: "a", layers: [{ source: { type: "wholeFilm", layer: breath }, cues: [] }] },
  ];
  assert.equal(findHumanLayer({ layered }, "breath"), undefined);
});
