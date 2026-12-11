import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPreparedWeapon } from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanWeapons } from "./admitHumanWeapons";

function weapon(id: string): IAutoMovieMotionHumanPreparedWeapon {
  return {
    id,
    bone: "rightHand",
    tip: { x: 0, y: 0, z: 0.1 },
    tail: { x: 0, y: 0, z: 0 },
    radius: 0.04,
    start: 0.1,
    end: 0.4,
    speed: 5,
  };
}

describe("admitHumanWeapons", (): void => {
  test("admits distinct weapon names within a part and across earlier parts", (): void => {
    assert.equal(admitHumanWeapons(
        "parts[1]",
        prepareHumanPart({ weapons: [weapon("elbow"), weapon("knee")] }),
        [prepareHumanPart({ weapons: [weapon("jab")] })],
      ), undefined);
  });

  test("refuses a duplicate weapon name against an earlier part", (): void => {
    assert.partialDeepStrictEqual(admitHumanWeapons(
          "parts[0]",
          prepareHumanPart({ weapons: [weapon("kick"), weapon("jab")] }),
          [prepareHumanPart({ weapons: [weapon("jab")] })],
        ), {
        kind: "parameter",
        axis: "parts[0].weapons[1].id",
        value: "jab",
      },
    );
  });

  test("refuses a duplicate weapon name within the same part", (): void => {
    assert.partialDeepStrictEqual(admitHumanWeapons(
          "base",
          prepareHumanPart({ weapons: [weapon("jab"), weapon("jab")] }),
          [],
        ), {
        kind: "parameter",
        axis: "base.weapons[1].id",
        value: "jab",
      },
    );
  });
});
