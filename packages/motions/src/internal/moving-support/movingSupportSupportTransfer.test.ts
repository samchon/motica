import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionFrameTargetOffset, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanEntryState, IAutoMovieMotionHumanPrepared, IAutoMovieMotionHumanProp, IAutoMovieQuaternion } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { movingSupportSupportTransfer } from "./movingSupportSupportTransfer";

describe("movingSupportSupportTransfer", (): void => {
  const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const ferry: IAutoMovieMotionHumanProp = {
    subject: "ferry",
    frame: { position: { x: 0, y: 0, z: 0.35 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "deck",
        kind: "surface",
        width: 2,
        depth: 2,
        frame: {
          translation: { x: 0, y: 0, z: 0 },
          rotation: identity,
          scale: { x: 1, y: 1, z: 1 },
        },
        extent: null,
      },
    ],
  };

  function deckFoot(x: number): IAutoMovieMotionFrameTargetOffset {
    return {
      type: "offset",
      of: { type: "site", entity: "ferry", site: "deck" },
      axes: "of",
      transform: { position: { x, y: 0, z: 0 }, rotation: identity },
    };
  }

  test("boards a shared deck over approach + transfer + settle seconds and publishes ride cuts when hands are free", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: Parameters<typeof movingSupportSupportTransfer>[0] = motionActionContext(
      body,
      {
        lead: "right" as const,
        onto: { left: deckFoot(0.11), right: deckFoot(-0.11) },
        approach: 0.45,
        transfer: 0.5,
        settle: 0.35,
      },
      { props: [ferry] },
    );

    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(movingSupportSupportTransfer(context));
    assert.ok(nclose(prepared.end, 1.3, 1e-12));
    assert.equal(prepared.family, "supportTransfer");
    assert.equal(prepared.decisive, "boarded");
    assert.ok("rideMovingSupport" in prepared.interrupts);
  });

  test("omits ride cuts when stepping onto world ground and refuses non-positive settle", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const deckSupports: IAutoMovieMotionHumanEntryState["supports"] = [
      { part: "leftFoot" as const, kind: "plant" as const, support: { kind: "prop" as const, subject: "ferry", point: "deck" } },
      { part: "rightFoot" as const, kind: "plant" as const, support: { kind: "prop" as const, subject: "ferry", point: "deck" } },
    ];
    const disembark: IAutoMovieMotionHumanPrepared = requireMotionValue(movingSupportSupportTransfer(
      motionActionContext(
        body,
        {
          lead: "left" as const,
          onto: {
            left: {
              type: "world" as const,
              transform: { position: { x: 0.11, y: 0, z: 0.65 }, rotation: identity },
            },
            right: {
              type: "world" as const,
              transform: { position: { x: -0.11, y: 0, z: 0.65 }, rotation: identity },
            },
          },
          approach: 0.45,
          transfer: 0.5,
          settle: 0.3,
        },
        {
          at: { x: 0, y: 0, z: 0.35 },
          props: [ferry],
          supports: deckSupports,
        },
      ),
    ));
    assert.deepEqual(disembark.interrupts, {});

    const refused: IAutoMovieMotionError = readMotionFinding(movingSupportSupportTransfer(
          motionActionContext(
            body,
            {
              lead: "right" as const,
              onto: { left: deckFoot(0.11), right: deckFoot(-0.11) },
              approach: 0.45,
              transfer: 0.5,
              settle: 0,
            },
            { props: [ferry] },
          ),
        ));
    assert.deepEqual([refused.kind, refused.axis], ["parameter", "settle"]);
  });
});
