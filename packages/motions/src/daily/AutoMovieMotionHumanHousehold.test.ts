import type { IAutoMovieMotionFrameSample, IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHousehold,
  AutoMovieMotionHumanPosture,
} from "../index";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { isHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/**
 * Household actions place their cues and retain or release the entering grip.
 *
 * Scenarios:
 * 1. Loading ends the bundle grip at the release after the receiving dwell.
 * 2. Scrubbing turns on the far pose and returns to the near pose. The turn
 *    replays after an out-of-order read and under another seed.
 * 3. Chopping, drinking and inhaler actuation preserve the fixed cue clocks
 *    and carry the working prop through the end.
 * 4. A drop releases the prop from the stationary entry grip at its fixed cue.
 * 5. Missing grips and a negative approach length refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios describe the chore outcomes, cue clocks, and adjacent refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares all six chores through their public methods with one in-memory body and prop, and reads the displayed scrubbing pose through the evaluator.
 * @evidence contracts/development/testing.md#independent-expectations The lengths fix the cue seconds, the station and 30 mm offset fix the scrub marks, and the stationary entry fixes the launch point and zero velocity.
 */
describe("daily household plan", () => {
  /** Compare the chore's own events to explicit seconds in clock order. */
  function expectCues(
    plan: IAutoMovieMotionHumanPrepared,
    decisive: string,
    cues: readonly (readonly [string, number])[],
  ): void {
    const events: IAutoMovieMotionHumanPrepared["events"] = plan.events.filter(
      (event) => cues.some(([name]) => name === event.name),
    );
    assert.deepEqual(plan.decisive, decisive, `${decisive} is decisive`);
    assert.deepEqual(events.map((event) => event.name), cues.map(([name]) => name), `${decisive} cue order`);
    for (const [index, [name, time]] of cues.entries())
      assert.ok(nclose(events[index]!.time, time, 1e-9), `${name} occurs at ${time} s`);
    assert.deepEqual(plan.interrupts.any?.[0]?.window, { start: 1, end: 1 }, `${decisive} allows a cut at the end`);
  }

  /** Read custody from the right hand's window, in seconds. */
  function expectGrip(plan: IAutoMovieMotionHumanPrepared, until: number): void {
    const grip: IAutoMovieMotionHumanPrepared["contacts"][number] | undefined =
      plan.contacts.find(
        (contact) => contact.kind === "grip" && contact.part === "rightHand",
      );
    assert.ok(grip !== undefined && grip.start === 0 && nclose(grip.end * plan.end, until, 1e-9), `the right grip holds from entry through ${until} s`);
  }

  /** An unturned fixture pose at the authored coordinates, in metres. */
  function translated(x: number, y: number, z: number): IAutoMovieRigidTransform {
    return {
      position: { x, y, z },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
  }

  test("Household actions place their cues and retain or release the entering grip", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest,
      joints: {
        ...rest.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const wristOf: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones(["rightHand"]);
    const wrist: IAutoMovieResolvedBone =
      wristOf.map(display(posture))[AutoMovieEngineBoneIndex.rightHand]!;
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0.025, y: -0.01, z: 0.015 },
      rotation: AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
    };
    const origin: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareCompose({
      position: wrist.worldPosition,
      rotation: wrist.worldRotation,
    })(carried).position;
    const prop: IAutoMovieMotionHumanProp = {
      subject: "heldProp",
      frame: translated(0, 0, 0),
      points: {},
      affordances: [
        {
          id: "base",
          kind: "surface",
          extent: null,
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    };
    const station: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: translated(origin.x, origin.y, origin.z),
    };
    function held<P extends object>(
      params: P,
      seed: string = "household-a",
      entry: IAutoMovieMotionHumanPosture = posture,
    ): IAutoMovieMotionHumanActionContext<P> {
      return motionActionContext(body, params, {
        posture: entry,
        seed,
        props: [prop],
        holds: { right: prop.subject },
        carried: { right: carried },
      });
    }

    const laundry: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHousehold.loadLaundry(
        held<AutoMovieMotionHumanHousehold.ILoadLaundry>({
          bundle: prop.subject,
          side: "right",
          baseSite: "base",
          receiving: station,
          approachSeconds: 0.55,
          dwellSeconds: 0.2,
          retractSeconds: 0.45,
        }),
      ));
    expectCues(laundry, "loaded", [
      ["loaded", 0.55],
      ["released", 0.75],
    ]);
    expectGrip(laundry, 0.75);

    const scrub: AutoMovieMotionHumanHousehold.IWashDish = {
      sponge: prop.subject,
      side: "right",
      dish: station,
      contact: translated(0, 0, 0),
      far: translated(0, 0, 0.03),
      clear: translated(0, 0.02, 0),
      approachSeconds: 0.4,
      outSeconds: 0.4,
      backSeconds: 0.4,
      liftSeconds: 0.4,
    };
    function wash(seed: string): (time: number) => IAutoMovieRigidTransform {
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IWashDish> =
        held(scrub, seed);
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHousehold.washDish(
        context,
      ));
      expectCues(plan, "scrubStart", [
        ["scrubStart", 0.4],
        ["scrubTurn", 0.8],
        ["scrubEnd", 1.2],
      ]);
      expectGrip(plan, 1.6);
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
        plan.inputs.map(({ target }: IAutoMovieMotionHumanPreparedInput): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
          AutoMovieMotionHumanFrame.prepareSample(context, { target }),
        );
      return (time: number): IAutoMovieRigidTransform => {
        const shown: IAutoMovieMotionHumanPosture = read(
          time,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
          undefined,
          posture,
        );
        const hand: IAutoMovieResolvedBone =
          wristOf.map(display(shown))[AutoMovieEngineBoneIndex.rightHand]!;
        return AutoMovieEngineRigidTransform.prepareCompose({
          position: hand.worldPosition,
          rotation: hand.worldRotation,
        })(carried);
      };
    }
    const scrubAt: (time: number) => IAutoMovieRigidTransform = wash(
      "household-a",
    );
    const turn: IAutoMovieRigidTransform = scrubAt(0.8);
    assert.ok(vclose(turn.position, { ...origin, z: origin.z + 0.03 }, AutoMovieEngineFilmTolerance.SITE) &&
        vclose(scrubAt(1.2).position, origin, AutoMovieEngineFilmTolerance.SITE), "the sponge returns to contact after reaching 30 mm across the dish");
    for (const replay of [scrubAt(0.8), wash("household-b")(0.8)])
      assert.ok(vclose(turn.position, replay.position) && qclose(turn.rotation, replay.rotation), "the scrub's turn replays its position and attitude");

    const chop: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHousehold.chopOnBoard(
        held<AutoMovieMotionHumanHousehold.IChopOnBoard>({
          knife: prop.subject,
          side: "right",
          board: station,
          raised: translated(0, 0.025, 0),
          cut: translated(0, 0, 0.02),
          clear: translated(0, 0.025, 0.02),
          raiseSeconds: 0.4,
          cutSeconds: 0.35,
          liftSeconds: 0.35,
        }),
      ));
    expectCues(chop, "cut", [
      ["raised", 0.4],
      ["cut", 0.75],
    ]);
    expectGrip(chop, 1.1);

    const medicine: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHousehold.takeMedicine(
        held<AutoMovieMotionHumanHousehold.ITakeMedicine>({
          cup: prop.subject,
          side: "right",
          mouth: station,
          atLips: translated(0, 0.02, 0),
          tipped: {
            ...translated(0, 0.02, 0),
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
              5,
            ),
          },
          lowered: translated(0, 0, 0),
          raiseSeconds: 0.6,
          tipSeconds: 0.3,
          dwellSeconds: 0.3,
          lowerSeconds: 0.6,
        }),
      ));
    expectCues(medicine, "tipped", [
      ["atLips", 0.6],
      ["tipped", 0.9],
      ["lower", 1.2],
    ]);
    expectGrip(medicine, 1.8);

    const pressing: IAutoMovieMotionHumanPosture = {
      ...posture,
      joints: {
        ...posture.joints,
        rightIndexProximal: [0, 0, 0],
        rightIndexIntermediate: [0, 0, 0],
        rightIndexDistal: [0, 0, 0],
      },
    };
    const inhalerContext: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IUseInhaler> =
      held<AutoMovieMotionHumanHousehold.IUseInhaler>(
        {
          inhaler: prop.subject,
          side: "right",
          mouth: station,
          sealed: translated(0, 0.02, 0),
          lowered: translated(0, 0, 0),
          press: { type: "pose", digit: "index", flexion: [8, 4, 2] },
          raiseSeconds: 0.55,
          pressSeconds: 0.2,
          releaseSeconds: 0.25,
          lowerSeconds: 0.5,
        },
        "household-a",
        pressing,
      );
    const inhaler: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHousehold.useInhaler(inhalerContext));
    expectCues(inhaler, "actuated", [
      ["sealed", 0.55],
      ["actuated", 0.75],
      ["lower", 1],
    ]);
    expectGrip(inhaler, 1.5);
    assert.ok(inhaler.tracks.some(
        (track) =>
          track.type === "joint" &&
          track.bone === "rightIndexProximal" &&
          nclose(track.start, 0.55, 1e-9),
      ), "the inhaler composes an index digit track");
    const readInhaler: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, inhaler);
    const inhalerInputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
      inhaler.inputs.map(({ target }: IAutoMovieMotionHumanPreparedInput): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
        AutoMovieMotionHumanFrame.prepareSample(inhalerContext, { target }),
      );
    for (const [time, flexion] of [
      [0.55, 0],
      [0.75, 8],
      [1, 0],
    ] as const) {
      const shown: IAutoMovieMotionHumanPosture = readInhaler(
        time,
        inhalerInputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
        undefined,
        pressing,
      );
      assert.ok(nclose(shown.joints.rightIndexProximal?.[0] ?? 0, flexion, 1e-7), `the extended index presses and returns at ${time} s`);
    }

    const dropParams: AutoMovieMotionHumanHousehold.IDropObject = {
      prop: prop.subject,
      side: "right",
      holdSeconds: 0.3,
      openSeconds: 0.45,
    };
    const drop: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanHousehold.dropObject(held(dropParams)));
    expectCues(drop, "dropped", [["dropped", 0.3]]);
    expectGrip(drop, 0.3);
    const launch: IAutoMovieMotionPropLaunch | undefined = drop.launches[0];
    assert.ok(drop.launches.length === 1 && launch !== undefined &&
        launch.prop === prop.subject && nclose(launch.time, 0.3, 1e-9) &&
        vclose(launch.point, origin) && vclose(launch.velocity, { x: 0, y: 0, z: 0 }), "the stationary grip supplies one launch at its entry point");
    assert.deepEqual(readMotionFinding(
        AutoMovieMotionHumanHousehold.dropObject(held({ ...dropParams, side: "left" })),
      ).kind, "affordance", "a hand without custody cannot drop the prop");

    assert.deepEqual(captureRefusal(isHumanMotionAbort, () =>
        AutoMovieMotionHumanHousehold.washDish(held({ ...scrub, side: "left" })),
      )?.kind, "affordance", "the working hand must enter with the sponge");
    assert.deepEqual(captureRefusal(isHumanMotionAbort, () =>
        AutoMovieMotionHumanHousehold.washDish(held({ ...scrub, approachSeconds: -0.4 })),
      )?.axis, "phases[0].length", "a negative scrub approach refuses beside the admitted positive one");
  });
});
