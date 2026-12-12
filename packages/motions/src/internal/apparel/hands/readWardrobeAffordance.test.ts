import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { readWardrobeAffordance } from "./readWardrobeAffordance";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HANDLE: IAutoMovieAffordance = contact("collar", "handle");
const APERTURE: IAutoMovieAffordance = contact("collar", "aperture");
const CUFF: IAutoMovieAffordance = contact("cuff", "aperture");
const SECOND: IAutoMovieAffordance = contact("cuff", "aperture");

describe("readWardrobeAffordance", () => {
  test("returns the first declared contact with the id and any requested kind", () => {
    const prop: IAutoMovieMotionHumanPropReader["prop"] = wearable([
      HANDLE,
      APERTURE,
      CUFF,
      SECOND,
    ]);

    assert.equal(requireMotionValue(readWardrobeAffordance(prop, "collar")), HANDLE);
    assert.equal(requireMotionValue(readWardrobeAffordance(prop, "collar", "aperture")), APERTURE);
    assert.equal(requireMotionValue(readWardrobeAffordance(prop, "cuff", "aperture")), CUFF);
  });

  test("refuses an absent contact or one of another kind", () => {
    for (const [prop, id, kind] of [
      [wearable([HANDLE]), "cuff", undefined],
      [wearable([HANDLE]), "collar", "aperture"],
      [wearable(undefined), "collar", undefined],
    ] as const) {
      const missing = readWardrobeAffordance(prop, id, kind);
      assert.equal(missing.value, null);
      const finding = readMotionFinding(missing);
      assert.deepEqual([finding.kind, finding.path, finding.value], ["affordance", "opening", id]);
      assert.equal(finding.reason, "the wearable does not declare a compatible contact");
    }
  });
});

function contact(id: string, kind: IAutoMovieAffordance["kind"]): IAutoMovieAffordance {
  return {
    id,
    kind,
    extent: null,
    width: 0.1,
    height: 0.1,
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  } as IAutoMovieAffordance;
}

function wearable(
  affordances: readonly IAutoMovieAffordance[] | undefined,
): IAutoMovieMotionHumanPropReader["prop"] {
  return (
    affordances === undefined ? {} : { affordances }
  ) as IAutoMovieMotionHumanPropReader["prop"];
}
