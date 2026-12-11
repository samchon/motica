import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import type { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { everydayPointAt } from "./everydayPointAt";

describe("everydayPointAt", (): void => {
  test("points at 0.75 s, relaxes at 1.5 s, aims the index at the target and refuses a holding hand", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(entry.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const params: AutoMovieMotionHumanEveryday.IPointAt = {
      side: "right",
      target: {
        type: "world",
        transform: {
          position: { x: shoulder.x, y: shoulder.y - 0.15, z: shoulder.z + 1 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      approach: 0.75,
      recovery: 0.75,
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayPointAt({ ...entry, params }));

    assert.deepEqual(
      plan.events.map(({ name }: IAutoMovieMotionEvent): string => name),
      ["point", "relax"],
    );
    assert.ok(nclose(plan.events[0]!.time, 0.75) && nclose(plan.events[1]!.time, 1.5));
    assert.equal(plan.decisive, "point");
    assert.ok(nclose(plan.end, 1.5));
    assert.equal(plan.interrupts.any?.length, 1);
    assert.deepEqual(plan.interrupts.any?.[0]?.window, { start: "relax", end: 1 });
    const aim: IAutoMovieMotionHumanPreparedTrack | undefined = plan.tracks.find(
      (track: IAutoMovieMotionHumanPreparedTrack): boolean => track.type === "aim",
    );
    assert.ok(aim?.type === "aim");
    assert.equal(aim.chain.at(-1)?.bone, "rightIndexProximal");
    assert.ok(plan.inputs.some((input: IAutoMovieMotionHumanPrepared["inputs"][number]): boolean => input.name === aim.input && input.target === params.target));
    assert.deepEqual(
      plan.contacts.map(({ part, kind }: IAutoMovieMotionHumanPrepared["contacts"][number]): [string, string] => [part, kind]),
      [
        ["leftFoot", "plant"],
        ["rightFoot", "plant"],
      ],
    );
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(everydayPointAt({
      ...entry,
      params,
      entry: { ...entry.entry, holds: { right: "cup" } },
    }));
    assert.deepEqual([refusal.kind, refusal.axis], ["affordance", "side"]);
  });
});
