import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionSlot } from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanClaims } from "./admitHumanClaims";

test("admits one slot claimed by two parts at times that only touch", () => {
  assert.equal(
    admitHumanClaims(
      [
        prepareHumanPart({}),
        prepareHumanPart({ claims: [claim("cup", "handle", 0, 1)] }),
        prepareHumanPart({
          claims: [claim("cup", "handle", 1, 2), claim("chair", "seat", 0, 2)],
        }),
      ],
      region,
    ),
    undefined,
  );
});

test("refuses a slot two parts claim at overlapping times as an affordance", () => {
  const declined: ReturnType<typeof admitHumanClaims> =
    admitHumanClaims(
        [
          prepareHumanPart({}),
          prepareHumanPart({ claims: [claim("cup", "handle", 0, 1)] }),
          prepareHumanPart({
            claims: [claim("chair", "seat", 0, 2), claim("cup", "handle", 0.5, 1.5)],
          }),
        ],
        region,
    );
  assert.deepEqual(
    [declined?.finding.kind, declined?.finding.axis, declined?.finding.value],
    ["affordance", "parts[1].claims[1]", "cup.handle"],
  );
});

test("admits both hands gripping one body region, and refuses both on a prop's site", () => {
  function both(entity: string, site: string): ReturnType<typeof admitHumanClaims> {
    return admitHumanClaims(
      [
        prepareHumanPart({}),
        prepareHumanPart({ claims: [claim(entity, site, 0, 2, "leftHand")] }),
        prepareHumanPart({ claims: [claim(entity, site, 0, 2)] }),
      ],
      region,
    );
  }
  assert.equal(both("b", "nape"), undefined);
  const declined: ReturnType<typeof admitHumanClaims> = both("cup", "handle");
  assert.deepEqual(
    [declined?.finding.kind, declined?.finding.value],
    ["affordance", "cup.handle"],
  );
});

/** Whether a site is a body region: the nape is, a handle is not. */
function region(site: string): boolean {
  return site === "nape";
}

/** A hand of the performer gripping an entity's site over a window. */
function claim(
  entity: string,
  site: string,
  start: number,
  end: number,
  effector: string = "rightHand",
): IAutoMovieMotionSlot.IClaim {
  return {
    entity,
    site,
    role: "grip",
    holder: { entity: "a", effector },
    start,
    end,
  };
}
