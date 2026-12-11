import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanInterruptRow } from "@automovie/interface";

import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { IPrevious } from "./IPrevious";
import { find } from "./find";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { ICut } from "./ICut";

describe("find", (): void => {
  const rowAny: IAutoMovieMotionHumanInterruptRow = {
    kind: "inertialize",
    entry: 0,
    window: { start: 0, end: 1 },
    blend: 0.2,
  };
  const rowSpecific: IAutoMovieMotionHumanInterruptRow = {
    kind: "inertialize",
    entry: 0,
    window: { start: 0.25, end: 0.75 },
    blend: 0.1,
  };
  const rowPhase: IAutoMovieMotionHumanInterruptRow = {
    kind: "phase",
    entry: 0,
    marker: "peak",
    window: { start: 0, end: 1 },
    blend: 0.15,
  };

  function previous(
    interrupts: IPrevious["motion"]["interrupts"],
    events: IPrevious["motion"]["events"] = [],
  ): IPrevious {
    return {
      name: "walk",
      offset: 1,
      end: 3,
      motion: {
        ...prepareHumanPart({ events }),
        end: 2,
        interrupts,
      },
    };
  }

  test("returns null on a natural end without a cut or a gap after the previous action", (): void => {
    const prev: IPrevious = previous({ any: [rowAny] });
    assert.equal(
      requireMotionValue(find(
        prev,
        { end: 3 },
        {
          subject: "a",
          previous: prev,
          before: { end: 3 },
          name: "stand",
          family: "stand",
          start: 3,
          accepts: {},
        },
      )),
      null,
    );
    assert.equal(
      requireMotionValue(find(
        prev,
        { end: 3, cut: { ratio: 1, time: 3 } },
        {
          subject: "a",
          previous: prev,
          before: { end: 3, cut: { ratio: 1, time: 3 } },
          name: "stand",
          family: "stand",
          start: 3.5,
          accepts: {},
        },
      )),
      null,
    );
  });

  test("prefers target-name rows over family and any rows and checks phase marker alignment", (): void => {
    const prev: IPrevious = previous({ stand: [rowSpecific], any: [rowAny] });
    // At film t = 2 (local t = 1, share = 0.5), target-specific window [0.25, 0.75] matches.
    const hit: ICut | null = requireMotionValue(find(
      prev,
      { end: 3 },
      {
        subject: "a",
        previous: prev,
        before: { end: 3 },
        name: "stand",
        family: "stand",
        start: 2,
        accepts: {},
      },
    ));
    assert.ok(hit !== null);
    assert.ok(nclose(hit.share, 0.5, 1e-12));
    assert.equal(hit.row, rowSpecific);

    // At film t = 1.2 (local t = 0.2, share = 0.1), outside specific [0.25, 0.75] -> no row even though any exists.
    const miss: ICut | null = requireMotionValue(find(
      prev,
      { end: 3 },
      {
        subject: "a",
        previous: prev,
        before: { end: 3 },
        name: "stand",
        family: "stand",
        start: 1.2,
        accepts: {},
      },
    ));
    assert.ok(miss !== null);
    assert.equal(miss.row, undefined);

    // Phase-marker row requires a matching event at the cut time.
    const prevPhase: IPrevious = previous({ stand: [rowPhase] }, [{ name: "peak", time: 1 }]);
    assert.equal(
      requireMotionValue(find(
        prevPhase,
        { end: 3 },
        {
          subject: "a",
          previous: prevPhase,
          before: { end: 3 },
          name: "stand",
          family: "stand",
          start: 2,
          accepts: {},
        },
      ))?.row,
      rowPhase,
    );
    assert.equal(
      requireMotionValue(find(
        prevPhase,
        { end: 3 },
        {
          subject: "a",
          previous: prevPhase,
          before: { end: 3 },
          name: "stand",
          family: "stand",
          start: 2.5,
          accepts: {},
        },
      ))?.row,
      undefined,
    );
  });
});
