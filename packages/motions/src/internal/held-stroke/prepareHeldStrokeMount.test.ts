import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { prepareHeldStrokeMount } from "./prepareHeldStrokeMount";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A context whose only readable part is the receiving prop's contacts. */
function context(ids: readonly string[]): IAutoMovieMotionHumanActionContext<object> {
  const absent = (): never => {
    throw new Error("the mount reads only the receiving prop");
  };
  const affordances: IAutoMovieAffordance[] = ids.map((id: string): IAutoMovieAffordance => ({
    id,
    kind: "socket",
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    extent: null,
  }));
  return {
    subject: "cook",
    params: {},
    offset: 0,
    get entry(): never {
      return absent();
    },
    get body(): never {
      return absent();
    },
    get skill(): never {
      return absent();
    },
    prepareAim: absent,
    action: absent,
    performer: absent,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => {
      assert.equal(subject, "pan");
      return {
        prop: {
          subject,
          frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
          points: {},
          affordances,
        },
        frame: absent,
      };
    },
    meeting: absent,
    cue: absent,
    obstacles: absent,
    random: absent,
    series: absent,
  };
}

test("sets the prop on the named contact at the given share of the work", () => {
  assert.deepEqual(
    requireMotionValue(prepareHeldStrokeMount(
      context(["rim", "face"]), { prop: "egg", point: "face" }, "pan", 0.4, 0.8,
    )),
    { prop: "egg", onto: "pan", point: "face", start: 0.4 },
  );
});

test("refuses a contact the receiving prop lacks and lists the ones it has", () => {
  const result: ReturnType<typeof prepareHeldStrokeMount> = prepareHeldStrokeMount(
    context(["rim"]), { prop: "egg", point: "face" }, "pan", 0.4, 0.8,
  );
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "point");
  assert.equal(error.location?.filmTime, 0.8);
  assert.deepEqual(error.feasible, { kind: "alternatives", values: ["rim"] });
});
