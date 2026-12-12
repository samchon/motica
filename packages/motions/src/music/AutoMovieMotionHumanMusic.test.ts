import assert from "node:assert/strict";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBowViolinParams,
  IAutoMovieMotionHumanConduct,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieScheduleCue,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanMusic,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";

describe("music bow violin plan", () => {
  /** A fixture site with +Z along the hair or +X along the string. */
  function site(
    id: string,
    translation: IAutoMovieVector3,
    length?: number,
  ): IAutoMovieAffordance {
    return testAffordance(
      id,
      length === undefined ? "surface" : "bar",
      translation,
      AutoMovieEngineQuaternion.identity(),
      length === undefined ? {} : { length },
    );
  }

  /**
   * Time the chosen string's stroke and reverse its travel for the up-bow.
   *
   * Scenarios:
   *
   * 1. Down- and up-bows on E reverse the frog's travel. An up-bow on G
   *    follows G's frame.
   * 2. Both keep the scored duration on the string and use a separate lift
   *    key. The right grip stays closed through and past the lift.
   * 3. An unstaged violin and a stroke of zero seconds refuse.
   */
  test("Time the chosen string's stroke and reverse its travel for the up-bow", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...entry,
      joints: {
        ...entry.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const posed: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture },
    );
    const wrist: IAutoMovieResolvedBone =
      body.poseResolution.prepareBones(["rightHand"]).map(posed.entry.pose)[
        AutoMovieEngineBoneIndex.rightHand
      ]!;
    const halfTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
      { x: 0, y: 0, z: 1 },
    )(180);
    const bow: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "bow",
      {
        affordances: [
          site("hairFrog", { x: 0, y: 0, z: 0 }),
          site("hairTip", { x: 0, y: 0, z: 0.24 }),
        ],
      },
      { position: wrist.worldPosition, rotation: halfTurn },
    );
    const violin: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "violin",
      {
        affordances: [
          site("string1", { x: 0, y: 0, z: -0.012 }, 0.3),
          site("string4", { x: 0, y: 0, z: 0.012 }, 0.3),
        ],
      },
      {
        position: AutoMovieEngineVector3.add(wrist.worldPosition, {
          x: 0.12,
          y: -0.025,
          z: 0.09,
        }),
        rotation: AutoMovieEngineQuaternion.identity(),
        fixed: true,
      },
    );
    const params: IAutoMovieMotionHumanBowViolinParams = {
      bow: bow.subject,
      violin: violin.subject,
      string: "string1",
      duration: 0.625,
    };
    const options: motionActionContext.IOptions = {
      posture,
      holds: { right: bow.subject },
      carried: {
        right: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
            halfTurn,
          ),
        },
      },
      props: [bow, violin],
    };
    for (const [string, direction, sign] of [
      ["string1", "down", -1],
      ["string1", "up", 1],
      ["string4", "up", 1],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMusic.bowViolin(
        motionActionContext(body, { ...params, string, direction }, options),
      ));
      const trace: IAutoMovieMotionHumanPreparedLimb | undefined = plan.tracks.find(
        (track): track is IAutoMovieMotionHumanPreparedLimb =>
          track.type === "limb" && track.input === "trace.right",
      );
      const time = (name: string): number =>
        plan.events.find((event) => event.name === name)!.time;
      const eps: number = 1e-9;
      assert.deepStrictEqual(plan.decisive, "contact", "first sound is decisive");
      assert.deepStrictEqual(plan.inputs.find(({ name }) => name === trace?.input)?.target, { type: "site", entity: violin.subject, site: string }, "trace follows the selected string");
      assert.ok(trace !== undefined &&
          nclose(time("lift") - time("contact"), 0.625, eps) &&
          nclose(trace.start, time("contact"), eps) &&
          nclose(trace.position.times[1] ?? -1, time("lift"), eps) &&
          nclose(trace.end, plan.end, eps) &&
          plan.end > time("lift"), "stroke and lift use different spans");
      const width: number = (trace?.position.degree ?? 0) + 1;
      assert.ok(sign * (trace?.position.coefficients[2 * width + 1] ?? 0) > 0, "frog travel reverses with the stroke direction");
      assert.deepStrictEqual(plan.holds.map(({ prop, side, start }) => [prop, side, start]), [["bow", "right", 0]], "right grip persists");
    }
    const portable: IAutoMovieMotionHumanProp = { ...violin, fixed: false };
    for (const [changes, props, axis] of [
      [{ duration: 0 }, [bow, violin], "duration"],
      [{}, [bow, portable], "violin"],
    ] as const) {
      const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanMusic.bowViolin(
            motionActionContext(
              body,
              { ...params, ...changes },
              { ...options, props },
            ),
          ));
      assert.deepStrictEqual(refusal?.axis, axis, `refusal for ${axis}`);
    }
  });
});

describe("music conduct plan", () => {
  /** Read the authored times and custody from the public plan. */
  function checkPhrase(
    plan: IAutoMovieMotionHumanPrepared,
    beats: readonly number[],
    end: number,
  ): void {
    const eps: number = 1e-9;
    const frame: IAutoMovieMotionHumanPreparedInput | undefined = plan.inputs.find(
      ({ target }) => target.type === "root" && target.entity === undefined,
    );
    const trace: IAutoMovieMotionHumanPreparedLimb | undefined = plan.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedLimb =>
        track.type === "limb" && frame !== undefined && track.input === frame.name,
    );
    assert.deepStrictEqual(trace?.limb, "rightArm", "right baton arm");
    assert.ok(nclose(plan.end, end, eps), "complete stroke and recovery");
    assert.deepStrictEqual(plan.decisive, "strokeStart", "decisive first ictus");
    assert.ok(nclose(
        plan.events.find(({ name }) => name === "strokeStart")?.time ?? -1,
        beats[0]!,
        eps,
      ), "stroke starts on the first ictus");
    const events = plan.events.filter(({ name }) => name.startsWith("beat."));
    assert.deepStrictEqual(events.length, beats.length, "one cue per ictus");
    for (const [i, beat] of beats.entries()) {
      assert.deepStrictEqual(events[i]?.name, `beat.${i + 1}`, "ordered ictus name");
      assert.ok(nclose(events[i]?.time ?? -1, beat, eps) &&
          trace?.position.times.some((time: number): boolean => nclose(time, beat, eps)) === true, "ictus has the scored second and a trace key");
    }
    assert.ok(plan.interrupts.any?.[0]?.window.start === "strokeEnd" &&
        plan.interrupts.any[0].keep?.includes("grip") === true &&
        nclose(plan.events.find(({ name }) => name === "strokeEnd")?.time ?? -1, beats.at(-1)!, eps), "cuts open at the last ictus and preserve the grip");
    assert.deepStrictEqual(plan.holds.map(({ prop, side, start }) => [prop, side, start]), [["baton", "right", 0]], "entered baton remains held");
  }

  /**
   * Keep the conductor's score, trace keys and grip on the same action clock.
   *
   * Scenarios:
   *
   * 1. One 2/4 bar at 120 bpm puts the ictuses at 0.5 s and 1 s and
   *    returns the held baton over one further beat period.
   * 2. One 3/4 bar keeps uneven film cues in exact mode and evens them in
   *    regularized mode. Both modes attach a key to every ictus.
   * 3. Two 4/4 bars retain all eight ictuses and the final recovery.
   * 4. The declared hand and bar count must admit the baton stroke.
   */
  test("Keep the conductor's score, trace keys and grip on the same action clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanConduct.IParams = {
      baton: "baton",
      meter: "2/4",
      bars: 1,
    };
    const baton: IAutoMovieMotionHumanProp = {
      subject: params.baton,
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {
        tip: { point: { x: 0, y: 0, z: 0.1 }, normal: { x: 0, y: 1, z: 0 } },
      },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConduct.IParams> =
      motionActionContext(body, params, {
        holds: { right: baton.subject },
        carried: { right: baton.frame },
        props: [baton],
        offset: 10,
      });
    checkPhrase(requireMotionValue(AutoMovieMotionHumanMusic.conduct(context)), [0.5, 1], 1.5);

    const cues: readonly IAutoMovieScheduleCue[] = [
      { name: "tap", time: 9.75 },
      { name: "tap", time: 10.5 },
      { name: "other", time: 10.625 },
      { name: "tap", time: 10.75 },
      { name: "tap", time: 11.5 },
    ];
    for (const [mode, beats, end] of [
      ["exact", [0.5, 0.75, 1.5], 2.25],
      ["regularized", [0.5, 1, 1.5], 2],
    ] as const)
      checkPhrase(
        requireMotionValue(AutoMovieMotionHumanMusic.conduct({
          ...context,
          params: { ...params, meter: "3/4", lock: { of: "score", event: "tap", mode } },
          cue: (entity: string) => ({ success: true, value: entity === "score" ? cues : [] }),
        })),
        beats,
        end,
      );

    checkPhrase(
      requireMotionValue(AutoMovieMotionHumanMusic.conduct({
        ...context,
        params: { ...params, meter: "4/4", bars: 2 },
      })),
      [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4],
      4.5,
    );

    for (const [changes, axis] of [
      [{ hand: "left" }, "baton"],
      [{ bars: 0 }, "bars"],
    ] as const) {
      const refusal = readMotionFinding(
          AutoMovieMotionHumanMusic.conduct({
            ...context,
            params: { ...params, ...changes },
          }),
      );
      assert.deepStrictEqual(refusal.axis, axis, `refusal for ${axis}`);
    }
  });
});
