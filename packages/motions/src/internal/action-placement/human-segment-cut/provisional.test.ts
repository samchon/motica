import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanInterruptRow } from "@automovie/interface";

import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { IPrevious } from "./IPrevious";
import { provisional } from "./provisional";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("provisional", (): void => {
  test("returns null without a preceding segment and otherwise returns the legalising interrupt row", (): void => {
    assert.equal(
      requireMotionValue(provisional({
        subject: "a",
        previous: undefined,
        before: undefined,
        name: "stand",
        family: "stand",
        start: 0,
        accepts: {},
      })),
      null,
    );

    const row: IAutoMovieMotionHumanInterruptRow = {
      kind: "inertialize",
      entry: 0,
      window: { start: 0.2, end: 0.8 },
      blend: 0.15,
    };
    const prev: IPrevious = {
      name: "walk",
      offset: 0,
      end: 2,
      motion: { ...prepareHumanPart({}), end: 2, interrupts: { stand: [row] } },
    };
    assert.equal(
      requireMotionValue(provisional({
        subject: "a",
        previous: prev,
        before: { end: 2 },
        name: "stand",
        family: "stand",
        start: 1,
        accepts: {},
      })),
      row,
    );
    assert.equal(
      requireMotionValue(provisional({
        subject: "a",
        previous: prev,
        before: { end: 2 },
        name: "stand",
        family: "stand",
        start: 0.1,
        accepts: {},
      })),
      null,
    );
  });
});
