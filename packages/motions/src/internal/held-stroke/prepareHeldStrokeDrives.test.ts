import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropDrive,
} from "@automovie/interface";

import { prepareHeldStrokeDrives } from "./prepareHeldStrokeDrives";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/** A context whose only readable parts are its offset and one prop's reader. */
function context(
  reader: IAutoMovieMotionHumanPropReader,
): IAutoMovieMotionHumanActionContext<object> {
  const absent = (): never => {
    throw new Error("the drives read only the held prop");
  };
  return {
    subject: "cook",
    params: {},
    offset: 2,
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
    prop: (): IAutoMovieMotionHumanPropReader => reader,
    meeting: absent,
    cue: absent,
    obstacles: absent,
    random: absent,
    series: absent,
  };
}

/** An articulation with its travel. */
function hinge(id: string, travel?: number): IAutoMovieAffordance {
  return {
    id,
    kind: "hinge",
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    extent: null,
    ...(travel === undefined ? {} : { travel }),
  };
}

/** A held prop with these articulations and an optional state reader. */
function reader(
  affordances: readonly IAutoMovieAffordance[],
  state?: (t: number) => Readonly<Record<string, number>>,
): IAutoMovieMotionHumanPropReader {
  return {
    prop: {
      subject: "tongs",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {},
      affordances,
    },
    frame: (): never => {
      throw new Error("the drives never read the prop frame");
    },
    ...(state === undefined ? {} : { state }),
  };
}

/** Tongs whose jaw stands at 10 at the action offset, 2 s. */
const TONGS: IAutoMovieMotionHumanPropReader = reader(
  [hinge("jaw", 30)],
  (t: number): Readonly<Record<string, number>> => (t === 2 ? { jaw: 10 } : {}),
);

test("eases from the state at the action's offset to the target, landing on both ends", (): void => {
  const [drive]: IAutoMovieMotionPropDrive[] = requireMotionValue(prepareHeldStrokeDrives(context(TONGS), "tongs", [{ articulation: "jaw", to: 20 }], 4, 1, 3));
  assert.equal(drive!.prop, "tongs");
  assert.equal(drive!.articulation, "jaw");
  assert.equal(drive!.start, 0.25);
  assert.equal(drive!.end, 0.75);
  assert.equal(drive!.travel(1), 10);
  assert.equal(drive!.travel(3), 20);
  // Smoothstep is symmetric: halfway in time is halfway in travel.
  assert.equal(drive!.travel(2), 15);
  // Before its start and after its end it holds its ends.
  assert.equal(drive!.travel(0), 10);
  assert.equal(drive!.travel(4), 20);
});

test("starts from rest when the prop reports no state", (): void => {
  const [drive]: IAutoMovieMotionPropDrive[] = requireMotionValue(prepareHeldStrokeDrives(
    context(reader([hinge("jaw", 30)])),
    "tongs",
    [{ articulation: "jaw", to: 30 }],
    1,
    0,
    1,
  ));
  assert.equal(drive!.travel(0), 0);
  assert.equal(drive!.travel(1), 30);
});

test("refuses an articulation the prop lacks, one without travel, and a target beyond its travel", (): void => {
  const pliers: IAutoMovieMotionHumanPropReader = reader([hinge("jaw", 30), hinge("lock")]);
  for (const [articulation, to, kind] of [
    ["lid", 1, "affordance"],
    ["lock", 1, "affordance"],
    ["jaw", 31, "parameter"],
    ["jaw", -1, "parameter"],
  ] as const) {
    const result: ReturnType<typeof prepareHeldStrokeDrives> =
      prepareHeldStrokeDrives(context(pliers), "tongs", [{ articulation, to }], 1, 0, 1);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(error.kind, kind);
    assert.equal(error.axis, "drive");
    assert.equal(error.location?.filmTime, kind === "affordance" ? 2 : 3);
  }
  // The travel's own ends are admitted.
  assert.equal(requireMotionValue(prepareHeldStrokeDrives(context(pliers), "tongs", [{ articulation: "jaw", to: 30 }], 1, 0, 1)).length, 1);
});
