import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanExpressive,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPosture,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/** Exercise the fingerspelling, wall mime and coin reveal templates. */
describe("expressive plan", () => {
  /**
   * Preserve the key order and final display of an authored fingerspelling phrase.
   *
   * Scenarios:
   *
   * 1. Two digit poses occur on the left hand, with exact letter and cut cues.
   * 2. The last letter holds until recovery and returns to entry. Two seeds
   *    give the same exact poses at out-of-order and repeated samples.
   * 3. A zero letter span and an occupied signing hand refuse.
   */
  async function checkFingerspelling(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanExpressive.IFingerspell = {
      side: "left",
      approach: 0.25,
      letters: [
        {
          duration: 0.125,
          digits: [{ type: "pose", digit: "middle", flexion: [4, 2, 1] }],
        },
        {
          duration: 0.25,
          digits: [{ type: "pose", digit: "middle", flexion: [8, 4, 2] }],
        },
      ],
      recover: 0.375,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IFingerspell> =
      motionActionContext(body, params, { posture: REST });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpressive.fingerspell(
      context,
    ));
    checkSchedule(plan, 1, "letter.2", "spellingEnded", [
      ["letter.1", 0.25],
      ["letter.2", 0.375],
      ["spellingEnded", 0.625],
    ]);

    const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpressive.fingerspell(
      motionActionContext(body, params, { posture: REST, seed: "different" }),
    ));
    checkSchedule(replay, 1, "letter.2", "spellingEnded", [
      ["letter.1", 0.25],
      ["letter.2", 0.375],
      ["spellingEnded", 0.625],
    ]);
    for (const prepared of [plan, replay]) {
      const read: ReturnType<typeof preparePosture> = preparePosture(
        body,
        prepared,
        REST,
      );
      for (const [time, flexion] of [
        [0.5, 8],
        [0.25, 4],
        [1, 0],
        [0.375, 8],
        [0, 0],
        [0.5, 8],
      ] as const) {
        const pose: IAutoMovieMotionHumanPosture = read(time);
        assert.ok(nclose(pose.joints.leftMiddleProximal?.[0] ?? 0, flexion, ANGLE_EPS) &&
          nclose(pose.joints.rightMiddleProximal?.[0] ?? 0, 0, ANGLE_EPS), `only the signing hand takes its authored pose at ${time} s`);
      }
    }

    checkResultRefusal("coincident letter keys", "parameter", "keys[1].time",
      AutoMovieMotionHumanExpressive.fingerspell({
        ...context,
        params: {
          ...params,
          letters: [{ ...params.letters[0], duration: 0 }, params.letters[1]!],
        },
      }),
    );
    checkResultRefusal("occupied signing hand", "affordance", "side",
      AutoMovieMotionHumanExpressive.fingerspell(
        motionActionContext(body, params, {
          posture: REST,
          holds: { left: "prop" },
        }),
      ),
    );
  }

  /**
   * Hold a flat palm at a fixed pantomime wall point through the declared pause.
   *
   * Scenarios:
   *
   * 1. The palm reaches the authored wall point, waits there and leaves on cue.
   * 2. The wall creates no material contact. The feet keep their entered support.
   * 3. A wall beyond the arm's range refuses with no body recruitment.
   */
  async function checkWallMime(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(entry.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const point: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.25,
      z: shoulder.z + 0.45,
    };
    const params: AutoMovieMotionHumanExpressive.IMimeWall = {
      side: "right",
      wall: {
        type: "world",
        transform: {
          position: point,
          rotation: AutoMovieEngineMath.rotationBetween(
            { x: 0, y: 1, z: 0 },
            { x: 0, y: 0, z: -1 },
          ),
        },
      },
      approach: 0.75,
      hold: 0.5,
      recover: 0.75,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IMimeWall> =
      { ...entry, params };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpressive.mimeWall(context));
    checkSchedule(plan, 2, "wallTouched", "wallReleased", [
      ["wallTouched", 0.75],
      ["wallReleased", 1.25],
    ]);
    assert.deepEqual(plan.contacts.map(({ part, kind, support }) => [part, kind, support.kind]), [
        ["leftFoot", "plant", "ground"],
        ["rightFoot", "plant", "ground"],
      ], "only the planted feet have material contact");

    const read: ReturnType<typeof preparePosture> = preparePosture(
      body,
      plan,
      entry.entry.posture,
    );
    const shown: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body, entry.entry.pose);
    const palm: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "palm", "flat");
    const bound: number = AutoMovieEngineFilmTolerance.SITE;
    for (const time of [1.125, 0.75, 1.25, 1.125]) {
      const placed: IAutoMovieMotionHumanHand.IFrame = palm(shown(read(time)));
      assert.ok(AutoMovieEngineVector3.distance(placed.point, point) <= bound, `palm stays within the 5 mm film bound at ${time} s`);
    }
    assert.ok(AutoMovieEngineVector3.distance(palm(shown(read(2))).point, point) > bound, "the palm leaves the wall by the end");

    const refused: ReturnType<typeof AutoMovieMotionHumanExpressive.mimeWall> = AutoMovieMotionHumanExpressive.mimeWall({
          ...context,
          params: {
            ...params,
            wall: {
              ...params.wall,
              transform: {
                ...params.wall.transform,
                position: { ...point, z: point.z + 2 },
              },
            },
          },
        });
    assert.equal(readMotionFinding(refused).kind, "reach", "the unreachable wall refuses");
  }

  /**
   * Show the empty hand without changing the palmed coin's custody.
   *
   * Scenarios:
   *
   * 1. The empty right hand opens, holds the reveal and returns to its entry.
   * 2. The left hand keeps its entered grip beyond the final frame.
   * 3. Missing coin custody or an occupied displaying hand refuses.
   */
  async function checkCoinReveal(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = {
      ...REST,
      joints: { rightMiddleProximal: [8, 0, 0], leftMiddleProximal: [4, 0, 0] },
    };
    const coin: IAutoMovieMotionHumanProp = {
      subject: "coin",
      frame: {
        position: REST.root,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
    };
    const params: AutoMovieMotionHumanExpressive.ICoinVanishReveal = {
      coin: coin.subject,
      side: "right",
      open: [{ type: "pose", digit: "middle", flexion: [0, 0, 0] }],
      opening: 0.25,
      display: 0.5,
      recover: 0.25,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.ICoinVanishReveal> =
      motionActionContext(body, params, {
        posture,
        props: [coin],
        holds: { left: coin.subject },
      });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExpressive.coinVanishReveal(
      context,
    ));
    checkSchedule(plan, 1, "emptyHandShown", "displayEnded", [
      ["emptyHandShown", 0.25],
      ["displayEnded", 0.75],
    ]);
    assert.deepEqual(plan.holds.map(({ prop, side }) => [prop, side]), [["coin", "left"]], "the coin remains held by the left hand");
    assert.ok(nclose(plan.holds[0]!.start, 0, TIME_EPS) &&
      plan.launches.length === 0 && plan.mounts.length === 0 && plan.wears.length === 0, "the hold starts at entry and publishes no release");
    const grip = plan.contacts.find(({ kind }) => kind === "grip");
    assert.ok(grip?.part === "leftHand" && grip.support.kind === "prop" && grip.support.subject === "coin" &&
      nclose(grip.start, 0, TIME_EPS) && nclose(grip.end, 1, TIME_EPS), "the left hand holds the coin over the whole act");

    const read: ReturnType<typeof preparePosture> = preparePosture(
      body,
      plan,
      posture,
    );
    for (const [time, flexion] of [
      [0.5, 0],
      [0, 8],
      [0.25, 0],
      [1, 8],
      [0.75, 0],
      [0.5, 0],
    ] as const) {
      const pose: IAutoMovieMotionHumanPosture = read(time);
      assert.ok(nclose(pose.joints.rightMiddleProximal?.[0] ?? 0, flexion, ANGLE_EPS) &&
        nclose(pose.joints.leftMiddleProximal?.[0] ?? 0, 4, ANGLE_EPS), `the reveal and retained grip at ${time} s`);
    }

    checkResultRefusal("missing palmed coin", "affordance", "coin",
      AutoMovieMotionHumanExpressive.coinVanishReveal(
        motionActionContext(body, params, { posture, props: [coin] }),
      ),
    );
    checkResultRefusal("occupied displaying hand", "affordance", "side",
      AutoMovieMotionHumanExpressive.coinVanishReveal({
        ...context,
        params: { ...params, side: "left" },
      }),
    );
  }

  /** Read a prepared posture without rebuilding any part of the action. */
  function preparePosture(
    body: IAutoMovieMotionHumanBody,
    plan: IAutoMovieMotionHumanPrepared,
    entry: IAutoMovieMotionHumanPosture,
  ): (time: number) => IAutoMovieMotionHumanPosture {
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    return (time: number): IAutoMovieMotionHumanPosture => read(
      time,
      [],
      undefined,
      entry,
    );
  }

  /** Require the authored cues in order and cuts after the last held beat. */
  function checkSchedule(
    plan: IAutoMovieMotionHumanPrepared,
    end: number,
    decisive: string,
    cut: string,
    expected: readonly (readonly [string, number])[],
  ): void {
    assert.ok(nclose(plan.end, end, TIME_EPS), "plan length in seconds");
    assert.deepEqual(plan.decisive, decisive, "decisive cue");
    assert.deepEqual(plan.events.map(({ name }) => name), expected.map(([name]) => name), "cue order");
    for (const [i, [name, time]] of expected.entries())
      assert.ok(nclose(plan.events[i]!.time, time, TIME_EPS), `${name} occurs at ${time} s`);
    for (const action of ["stand", "walk"] as const) {
      const row = plan.interrupts[action]?.[0];
      assert.ok(row?.window.start === cut && row.window.end === 1 && row.entry === 0 && row.kind === "inertialize", `cut to ${action} opens on ${cut} and uses the entry pose`);
    }
  }

  /** Check the kind and input path returned by an authored digit command. */
  function checkResultRefusal(
    label: string,
    kind: IAutoMovieMotionError["kind"],
    path: string,
    result: ReturnType<typeof AutoMovieMotionHumanExpressive.fingerspell>,
  ): void {
    assert.ok(!result.success, label);
    assert.deepEqual([result.errors[0]?.kind, result.errors[0]?.path], [kind, path], label);
  }

  const REST: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };

  const TIME_EPS: number = 1e-12;

  const ANGLE_EPS: number = 1e-7;

  test("Exercise the fingerspelling, wall mime and coin reveal templates", async () => {
    await checkFingerspelling();
    await checkWallMime();
    await checkCoinReveal();
  });
});
