import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { indexHumanPerformanceView } from "../test/motions/indexHumanPerformanceView";
import { preparedCurve } from "../test/motions/preparedCurve";
import { preparedMotion } from "../test/motions/preparedMotion";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanLayerWindow } from "./prepareHumanLayerWindow";
import { sourceHumanLayers } from "./sourceHumanLayers";

describe("prepareHumanLayerWindow", () => {
  test("opens terminal end to Infinity on whole-film tracks, caps fade to half span, and refuses contact-channel overlaps or ambiguous anchors", async () => {
    const { state } = await standingPerformanceState();
    const basePerson: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const template: IAutoMovieMotionHumanSegment = basePerson.segments[0]!;
    const gripSegment: IAutoMovieMotionHumanPerformanceState.IPlacedSubject = {
      ...template,
      subject: "actor",
      id: "holdMug",
      name: "holdMug",
      entry: 0,
      entryTime: 1.0,
      offset: 1.0,
      end: 3.0,
      motion: {
        ...template.motion,
        end: 2.0,
        contacts: [
          {
            part: "leftHand",
            kind: "grip",
            support: { kind: "prop", subject: "mug" },
            start: 0.25, // film 1.5 s
            end: 0.75, // film 2.5 s
          },
        ],
      },
    };
    const person: IAutoMovieMotionHumanSegment.IPerson = {
      ...basePerson,
      segments: [gripSegment],
    };

    const dummyTrack = (
      start: number,
      end: number,
    ): IAutoMovieMotionHumanPreparedTrack => ({
      type: "joint",
      bone: "neck",
      blend: "add",
      start,
      end,
      angles: preparedCurve.held(0, 0, 0),
    });

    const headLayer: IAutoMovieMotionHumanLayer = {
      name: "breathe",
      channels: ["head"],
      prepare: (_ctx, win) =>
        preparedMotion.part({
          tracks: [
            dummyTrack(win.start, win.end),
            dummyTrack(win.start, win.end - 0.5),
          ],
        }),
    };
    const leftArmLayer: IAutoMovieMotionHumanLayer = {
      name: "waveLeft",
      channels: ["leftArm"],
      prepare: (_ctx, win) =>
        preparedMotion.part({
          tracks: [dummyTrack(win.start, win.end)],
        }),
    };

    const self: IHumanPerformanceState = indexHumanPerformanceView({
      ...state,
      schedule: { ...state.schedule, end: 5.0 },
      people: [person],
      anchors: [gripSegment],
      layered: sourceHumanLayers({
        actor: [{ type: "value", layer: headLayer, anchor: "breatheCue" }],
      }),
      clipped: [],
    });
    self.layered[0]!.layers[0]!.cues = [];

    const whole = prepareHumanLayerWindow(self, person, {
      type: "wholeFilm",
      layer: headLayer,
    });
    assert.ok(whole.success);
    assert.equal(whole.value.start, 0);
    assert.equal(whole.value.end, 5.0);
    assert.equal(whole.value.fade, 0);
    assert.equal(whole.value.part.tracks[0]!.end, Infinity);
    assert.equal(whole.value.part.tracks[1]!.end, 4.5);

    const shortWindow = prepareHumanLayerWindow(self, person, {
      type: "value",
      layer: headLayer,
      anchor: "breatheCue",
      start: 1.0,
      end: 1.2,
      fade: 0.5,
    });
    assert.ok(shortWindow.success);
    assert.ok(Math.abs(shortWindow.value.fade - 0.1) <= 1e-12);
    assert.equal(self.layered[0]!.layers[0]!.cues?.length, 4);

    // Touching exact boundary [0.5, 1.5] against [1.5, 2.5] is allowed (until == since).
    const boundarySafe = prepareHumanLayerWindow(self, person, {
      type: "value",
      layer: leftArmLayer,
      start: 0.5,
      end: 1.5,
    });
    assert.ok(boundarySafe.success);
    assert.equal(boundarySafe.value.part.tracks[0]!.end, 1.5);

    const overlap = prepareHumanLayerWindow(self, person, {
      type: "value", layer: leftArmLayer, start: 1.4, end: 1.8,
    });
    assert.ok(!overlap.success && overlap.value === null);
    assert.equal(overlap.errors[0]?.kind, "channel");
    assert.equal(overlap.errors[0]?.axis, "layers");

    const duplicate = prepareHumanLayerWindow(self, person, {
      type: "value", layer: headLayer, anchor: "holdMug", start: 0, end: 1,
    });
    assert.ok(!duplicate.success && duplicate.value === null);
    assert.equal(duplicate.errors[0]?.kind, "parameter");
    assert.equal(duplicate.errors[0]?.axis, "layers");
    assert.equal(duplicate.errors[0]?.value, "holdMug");

    const closed = prepareHumanLayerWindow(self, person, {
      type: "value", layer: headLayer, start: 2, end: 2,
    });
    assert.ok(!closed.success && closed.value === null);
    assert.equal(closed.errors[0]?.kind, "parameter");
    assert.equal(closed.errors[0]?.axis, "layers");
  });
});
