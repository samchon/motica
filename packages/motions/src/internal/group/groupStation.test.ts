import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanEnsemble, IAutoMovieMotionHumanFormation } from "@automovie/interface";


import { groupStation } from "./groupStation";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/** Two members; a refused station reads no anatomy. */
function ensemble(formation?: IAutoMovieMotionHumanFormation, id: string = "file"): IAutoMovieMotionHumanEnsemble.IEnsemble {
  return {
    input: {
      id,
      seed: "s",
      count: 2,
      ...(formation === undefined ? {} : { formation }),
      get bodies(): never {
        throw new Error("a station reads no body pool");
      },
    },
    members: [0, 1].map((index: number): IAutoMovieMotionHumanEnsemble.IMember => ({
      index,
      subject: `${id}.${index}`,
      role: null,
      get body(): never {
        throw new Error("a refused station reads no anatomy");
      },
      pool: 0,
      attributes: {},
      proficiency: { type: "level", level: "trained" },
      place: { at: { x: index, y: 0, z: 0 }, yaw: 0 },
      slot: null,
      detail: "full",
      prop: (name: string): string => `${id}.${index}.${name}`,
    })),
  };
}

const ONE_SLOT: IAutoMovieMotionHumanFormation = {
  frame: { kind: "fixed", at: { x: 0, y: 0, z: 0 }, heading: 0 },
  blocks: [{ layout: { kind: "arc", radius: 2, arcDegrees: 90 }, count: 1 }],
};

function refuses(props: Parameters<typeof groupStation>[0], kind: string, axis: string): void {
  const finding = readMotionFinding(groupStation(props));
  assert.deepEqual([finding.kind, finding.path], [kind, axis]);
}

describe("groupStation", () => {
  test("refuses a member with no formation given or created", () => {
    const group = ensemble();
    refuses({ ensemble: group, member: group.members[0]! }, "parameter", "formation");
  });

  test("refuses a member beyond the formation's slots, whichever formation supplies them", () => {
    const own = ensemble(ONE_SLOT);
    refuses({ ensemble: own, member: own.members[1]! }, "participant", "member");
    const bare = ensemble();
    refuses({ ensemble: bare, member: bare.members[1]!, formation: ONE_SLOT }, "participant", "member");
  });

  test("refuses a member of another group", () => {
    const group = ensemble(ONE_SLOT);
    const stranger: IAutoMovieMotionHumanEnsemble.IMember = ensemble(ONE_SLOT, "other").members[0]!;
    refuses({ ensemble: group, member: stranger }, "participant", "member");
  });
});
