import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { bracedHangStances } from "./bracedHangStances";
import type { IHangBracedStance } from "../locomotion/IHangBracedStance";
import type { IHangStaged } from "./IHangStaged";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("bracedHangStances", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "hold", length: 1.5, fixed: true }],
  }));
  const staged: IHangStaged[] = [
    {
      subject: "wall",
      name: "lh",
      target: { type: "site" as const, entity: "wall", site: "lh" },
      frame: (): ReturnType<IHangStaged["frame"]> =>
        ({ success: true, value: { position: { x: 0.2, y: 2, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } }),
    },
    {
      subject: "wall",
      name: "rh",
      target: { type: "site" as const, entity: "wall", site: "rh" },
      frame: (): ReturnType<IHangStaged["frame"]> =>
        ({ success: true, value: { position: { x: -0.2, y: 2, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } }),
    },
    {
      subject: "wall",
      name: "lf",
      target: { type: "site" as const, entity: "wall", site: "lf" },
      frame: (): ReturnType<IHangStaged["frame"]> =>
        ({ success: true, value: { position: { x: 0.2, y: 0.4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } }),
    },
    {
      subject: "wall",
      name: "rf",
      target: { type: "site" as const, entity: "wall", site: "rf" },
      frame: (): ReturnType<IHangStaged["frame"]> =>
        ({ success: true, value: { position: { x: -0.2, y: 0.4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } }),
    },
  ];

  test("returns null when any stance omits a limb or names a non-hand/foot effector", () => {
    const partial: IHangBracedStance[] | null = requireMotionValue(bracedHangStances(
      context,
      {
        phases,
        stances: [
          {
            time: "hold",
            holds: [
              { effector: { type: "hand", side: "left" }, target: { type: "site", entity: "wall", site: "lh" } },
              { effector: { type: "hand", side: "right" }, target: { type: "site", entity: "wall", site: "rh" } },
            ],
          },
        ],
      },
      staged,
    ));
    assert.equal(partial, null);
  });

  test("packs all four holds and resolves the stance's phase time when complete", () => {
    const complete: IHangBracedStance[] | null = requireMotionValue(bracedHangStances(
      context,
      {
        phases,
        stances: [
          {
            time: "end",
            holds: [
              { effector: { type: "hand", side: "left" }, target: { type: "site", entity: "wall", site: "lh" } },
              { effector: { type: "hand", side: "right" }, target: { type: "site", entity: "wall", site: "rh" } },
              { effector: { type: "foot", side: "left" }, target: { type: "site", entity: "wall", site: "lf" } },
              { effector: { type: "foot", side: "right" }, target: { type: "site", entity: "wall", site: "rf" } },
            ],
          },
        ],
      },
      staged,
    ));
    assert.ok(complete !== null);
    assert.equal(complete.length, 1);
    assert.ok(Math.abs(complete[0]!.time - 1.5) < 1e-12);
    assert.deepEqual(complete[0]!.holds.leftHand.point, { x: 0.2, y: 2, z: 0 });
    assert.deepEqual(complete[0]!.holds.rightFoot.point, { x: -0.2, y: 0.4, z: 0 });
  });
});
