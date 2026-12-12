import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesScaled,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { AutoMovieMotionHumanDefaults } from "./AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanLook } from "./AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "./AutoMovieMotionHumanVariation";

/**
 * An aim turns the chain from its root to the bone that carries an axis so
 * the axis points at the target, each joint within its range.
 *
 * On a trained m-average performer standing facing +Z, over a reach's phases,
 * the head's own forward at the entry taken as the aimed axis in the head's
 * frame and the chain rooted at the neck:
 *
 * 1. A target 2 m away and 25 degrees to the performer's left, level with the
 *    head, is aimed at: at the window's full weight the axis, read back by
 *    forward kinematics of the written posture, points at the target within
 *    the `contact.turn` default.
 * 2. Only the chain's joints change: the root and every joint outside the
 *    neck and the head are as the posture before it held them.
 * 3. Writing seconds forward or shuffled gives the same postures.
 * 4. A root the carrying bone does not descend from is refused with
 *    `parameter` on `root`; a held prop no hand holds with `affordance` on
 *    `effector.prop`; a target straight behind, aimed by the head joint alone
 *    (70 degrees of twist, 50 of extension), with `reach` on `target` when the
 *    part prepares.
 * 5. The part is one `aim`-stage modifier named `look.aim` on the head
 *    channel, reporting `contact.turn`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the aim, the untouched joints, the sampling order, the refusals and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the part through the owner and reads its modifier's postures by forward kinematics.
 * @evidence contracts/development/testing.md#independent-expectations The axis's world direction is recomputed from the written posture's head frame and compared with the direction to the target under the owner's own default tolerance.
 */
describe("look aim", () => {
  test("An aim turns the chain from its root to the bone that carries an axis so the axis points at the target, each joint within its range", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const tolerance: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "contact.turn",
    }).value;

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(["head"]);
    function head(posture: IAutoMovieMotionHumanPosture): {
      position: IAutoMovieVector3;
      rotation: IAutoMovieQuaternion;
    } {
      const read = demand.map(display(posture))[AutoMovieEngineBoneIndex.head]!;
      return { position: read.worldPosition, rotation: read.worldRotation };
    }
    const standing = head(entry);
    // The head's forward at the entry, in the head's own frame.
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(standing.rotation),
      { x: 0, y: 0, z: 1 },
    );
    function target(degrees: number): IAutoMovieVector3 {
      const radians: number = (degrees * Math.PI) / 180;
      return AutoMovieEngineVector3.add(standing.position, {
        x: 2 * Math.sin(radians),
        y: 0,
        z: 2 * Math.cos(radians),
      });
    }
    function build(
      props: Partial<IAutoMovieMotionHumanLook.IAim<IAutoMovieMotionHumanPhases.Instant>>,
    ): ReturnType<typeof AutoMovieMotionHumanLook.aim> {
      return AutoMovieMotionHumanLook.aim(context, {
        phases,
        start: "start",
        end: "end",
        effector: { type: "bone", bone: "head" },
        axis,
        root: "neck",
        target: {
          type: "world",
          transform: {
            position: target(25),
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        ...props,
      });
    }

    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(build({}));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }),
    );
    const evaluate: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    type Sample = ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>;
    const inputs: Sample[] = motion.inputs.map(
      ({ target, delay }: (typeof motion.inputs)[number]): Sample =>
        AutoMovieMotionHumanFrame.prepareSample(context, {
          target,
          ...(delay === undefined ? {} : { delay }),
        }),
    );
    function read(t: number): IAutoMovieMotionHumanPosture {
      return evaluate(
        t,
        inputs.map((input: Sample): IAutoMovieMotionFrameSample =>
          requireMotionValue(input(t)),
        ),
        undefined,
        entry,
      );
    }
    const aimed = read(phases.end / 2);
    const turned = head(aimed);
    const pointing: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      turned.rotation,
      axis,
    );
    const wanted: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(target(25), turned.position),
    );
    const miss: number =
      (Math.acos(
        Math.min(1, Math.max(-1, AutoMovieEngineVector3.dot(pointing, wanted))),
      ) *
        180) /
      Math.PI;
    assert.ok(miss <= tolerance, "at full weight the head's axis points at the target within contact.turn");

    assert.ok(JSON.stringify(aimed.root) === JSON.stringify(entry.root) &&
        (
          Object.keys({ ...entry.joints, ...aimed.joints }) as AutoMovieHumanoidBone[]
        ).every(
          (bone: AutoMovieHumanoidBone): boolean =>
            bone === "neck" ||
            bone === "head" ||
            JSON.stringify(aimed.joints[bone]) ===
              JSON.stringify(entry.joints[bone]),
        ), "only the neck and the head change");

    const seconds: readonly number[] = [0.2, 0.5, 0.9, 1.2, 1.4];
    const forward: string[] = seconds.map((s: number): string =>
      JSON.stringify(read(s)),
    );
    const shuffled: string[] = new Array<string>(seconds.length);
    for (const i of [4, 1, 3, 0, 2])
      shuffled[i] = JSON.stringify(
        read(seconds[i]!),
      );
    assert.deepEqual(shuffled, forward, "shuffled sampling matches forward");

    function refused(result: ReturnType<typeof build>): IAutoMovieMotionError {
      const finding: IAutoMovieMotionError = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.equal(finding.path, finding.axis);
      return finding;
    }
    const root: IAutoMovieMotionError = refused(build({ root: "leftHand" }));
    assert.deepEqual([root.kind, root.axis], ["parameter", "root"], "a root the carrier does not descend from is refused");
    const held: IAutoMovieMotionError = refused(
      build({ effector: { type: "held", prop: "torch" } }),
    );
    assert.deepEqual([held.kind, held.axis], ["affordance", "effector.prop"], "a prop no hand holds is refused");
    const behind: IAutoMovieMotionError = refused(build({
      root: "head",
      target: {
        type: "world",
        transform: {
          position: target(180),
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    }));
    assert.deepEqual([behind.kind, behind.axis], ["reach", "target"], "a target behind the head joint alone is refused as out of reach");

    assert.ok(part.tracks.length > 0 &&
        JSON.stringify(
          part.defaults.map(
            (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
          ),
        ) === JSON.stringify(["contact.turn"]), "head aim reports its angular tolerance");
  });
});

/**
 * A look turns the eyes, the head and the trunk onto a target as its recruit
 * allows, in the gaze split's shares, the head and the trunk on the head-turn
 * time of the gaze's amplitude, and leaves and returns to the posture before it
 * continuously.
 *
 * On a trained m-average performer standing facing +Z, over a reach's phases
 * from `start` to `end`, with targets 2 m from the eyes' midpoint at its
 * height, read at `contact` on the plateau:
 *
 * 1. A target 90 degrees to the left with the trunk recruited gives the trunk the
 *    yaw beyond the eyes' 15 and the head's 60, 15 degrees, as 9 to the chest
 *    and 6 to the lumbar spine.
 * 2. A target 90 degrees to the right mirrors it: -9 and -6.
 * 3. With the head recruited the trunk keeps its angles and the part writes the
 *    head channel only.
 * 4. With the eyes recruited the neck and the head keep their angles too, while
 *    the eyes turn.
 * 5. The shift's measure gives the direction (90 degrees yaw, level) and each
 *    part's turn time: the eyes a saccade of twice their 15-degree share, 2.2 x
 *    30 + 21 = 87 ms; the head a turn of its 60 degrees, 0.15 + 0.004 x 60 =
 *    0.39 s; the trunk a turn of its 15, 0.21 s.
 * 6. The window's opening returns the posture unchanged; at the midpoint of the
 *    trunk's own ramp the trunk holds half its turn.
 * 7. The part's `gazeOn` falls when the eyes arrive and its `settled` when the
 *    slowest part, the head, ends its turn.
 * 8. With `cue: "seen"`, a target the performer could not foresee, the head and
 *    the trunk start 0.0325 s after the eyes (the saccade leads the head by 25
 *    to 40 ms, Zangemeister and Stark 1982): the trunk holds half its turn that
 *    much later, `gazeOn` stays with the eyes and `settled` falls that much
 *    later.
 * 9. Hanging arms join the modifier's channels when the shift turns the trunk, and
 *    not when only the head may join.
 * 10. A look the head may join reports the defaults `gaze.eyeShare`,
 *     `gaze.headShare`, `gaze.headDown` and `gaze.headUp` and the timing
 *     (`gaze.saccadeBase`, `gaze.saccadeRate`, `gaze.turnBase`,
 *     `gaze.turnRate`); the eyes alone report their share and the timing.
 * 11. The look's joint tracks span the action window. A peak of 0.5 halves
 *     the chest turn at contact.
 * 12. After a 2 s wait, an eyes-only look serving the approach has its
 *     `gazeOn` at the approach less the performer's quiet-eye
 *     duration (`Variation.anticipation`), an elite's window opening earlier
 *     than a novice's, and reports that one reading.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the split, the mirror, each recruit, the ramps and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Builds look parts through the owner and reads their prepared tracks and sampled postures.
 * @evidence contracts/development/testing.md#independent-expectations The trunk's share is 90 - 15 - 60 = 15 degrees split 0.6 and 0.4 by hand; the ramp's midpoint is half the head-turn time of a 90-degree amplitude, where the minimum-jerk weight is one half.
 */
describe("look at", () => {
  test("A look turns the eyes, the head and the trunk onto a target as its recruit allows, in the gaze split's shares, the head and the trunk on the head-turn time of the gaze's amplitude, and leaves and returns to the posture before it continuously", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const contact: number = phases.time("contact");

    const bones = body.poseResolution.prepareBones(["leftEye", "rightEye"]).map(
      context.entry.pose,
    );
    const eyes = AutoMovieEngineVector3.prepareLerp(
      bones[AutoMovieEngineBoneIndex.leftEye]!.worldPosition,
      bones[AutoMovieEngineBoneIndex.rightEye]!.worldPosition,
    )(0.5);
    // At yaw 0 the performer's left is +X and its facing +Z.
    const side = (sign: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(eyes, { x: 2 * sign, y: 0, z: 0 });

    function world(point: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
      return {
        type: "world",
        transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      };
    }
    function look(
      point: IAutoMovieVector3,
      recruit?: IAutoMovieMotionHumanGaze.Recruit,
      peak?: number,
      hanging?: readonly AutoMovieHumanSide[],
      cue?: "seen" | "signal",
    ): {
      part: IAutoMovieMotionHumanPreparedPart;
      at: (seconds: number) => IAutoMovieMotionHumanPosture;
    } {
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanLook.at(context, {
          phases,
          start: "start",
          end: "end",
          target: world(point),
          recruit,
          peak,
          hanging,
          cue,
        }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
        AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: preparedMotion.part(),
          parts: [part],
        }),
      );
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return { part, at: (seconds) => read(seconds, [], undefined, entry) };
    }
    function twist(
      posture: IAutoMovieMotionHumanPosture,
      bone: AutoMovieHumanoidBone,
    ): number {
      return (posture.joints[bone]?.[2] ?? 0) - (entry.joints[bone]?.[2] ?? 0);
    }
    function same(
      posture: IAutoMovieMotionHumanPosture,
      bone: AutoMovieHumanoidBone,
    ): boolean {
      return (
        JSON.stringify(posture.joints[bone] ?? null) ===
        JSON.stringify(entry.joints[bone] ?? null)
      );
    }

    const left: IAutoMovieMotionHumanPosture = look(side(1), "trunk").at(contact);
    assert.ok(nclose(twist(left, "chest"), 9, 1e-6) &&
        nclose(twist(left, "spine"), 6, 1e-6), "the trunk takes the 15 degrees beyond the eyes and the head, 9 to the chest and 6 to the spine");

    const right: IAutoMovieMotionHumanPosture = look(side(-1), "trunk").at(
      contact,
    );
    assert.ok(nclose(twist(right, "chest"), -9, 1e-6) &&
        nclose(twist(right, "spine"), -6, 1e-6), "the other side mirrors the trunk's turn");

    const headed = look(side(1), "head");
    const headOnly: IAutoMovieMotionHumanPosture = headed.at(contact);
    assert.ok(same(headOnly, "chest") &&
        same(headOnly, "spine") &&
        !same(headOnly, "neck") &&
        headed.part.tracks.every((track) => track.type === "joint" && ["leftEye", "rightEye", "neck", "head"].includes(track.bone)), "with the head recruited the trunk stays and the part writes the head only");

    const eyed: IAutoMovieMotionHumanPosture = look(side(1), "eyes").at(contact);
    assert.ok(same(eyed, "neck") &&
        same(eyed, "head") &&
        same(eyed, "chest") &&
        !same(eyed, "leftEye") &&
        !same(eyed, "rightEye"), "with the eyes recruited the neck and the head stay while the eyes turn");

    // The shift's parts at 90 degrees: the eyes a saccade of twice their 15
    // degree share, the head a turn of its 60, the trunk a turn of its 15.
    const eyeTime: number = (2.2 * 30 + 21) / 1000;
    const headTime: number = 0.15 + 0.004 * 60;
    const trunkTime: number = 0.15 + 0.004 * 15;
    const measured: IAutoMovieMotionHumanLook.IMeasured =
      requireMotionValue(AutoMovieMotionHumanLook.prepareMeasure(context, {
        target: world(side(1)),
        recruit: "trunk",
      })(0));
    assert.ok(nclose(measured.yaw, 90, 1e-6) &&
        nclose(measured.pitch, 0, 1e-6) &&
        nclose(measured.eyes, eyeTime, 1e-9) &&
        nclose(measured.head, headTime, 1e-9) &&
        nclose(measured.trunk, trunkTime, 1e-9), "the measure gives the direction and each part's turn time");

    const timed = look(side(1), "trunk");
    assert.ok(same(timed.at(0), "chest") && same(timed.at(0), "neck") &&
        nclose(twist(timed.at(trunkTime / 2), "chest"), 4.5, 1e-6), "the look starts from the posture and holds half the trunk's turn at its own ramp's midpoint");
    const event = (name: string): number =>
      timed.part.events.find(
        (e: IAutoMovieMotionEvent): boolean => e.name === name,
      )!.time;
    assert.ok(nclose(event("gazeOn"), eyeTime, 1e-9) &&
        nclose(event("settled"), headTime, 1e-9), "the eyes arrive at gazeOn and the slowest part ends at settled");

    // A target the performer could not foresee: the head and the trunk start
    // 0.0325 s after the eyes.
    const lag: number = 0.0325;
    const cued = look(side(1), "trunk", undefined, undefined, "seen");
    const cuedEvent = (name: string): number =>
      cued.part.events.find(
        (e: IAutoMovieMotionEvent): boolean => e.name === name,
      )!.time;
    assert.ok(nclose(twist(cued.at(lag + trunkTime / 2), "chest"), 4.5, 1e-6) &&
        twist(cued.at(trunkTime / 2), "chest") < 4.5 - 0.5 &&
        nclose(cuedEvent("gazeOn"), eyeTime, 1e-9) &&
        nclose(cuedEvent("settled"), lag + headTime, 1e-9), "a cued look starts the head and the trunk after the eyes");

    const hung = look(side(1), "trunk", undefined, ["left", "right"]);
    const unhung = look(side(1), "head", undefined, ["left", "right"]);
    assert.ok(["leftUpperArm", "rightUpperArm"].every((bone) =>
        hung.part.tracks.some((track) => track.type === "joint" && track.bone === bone) &&
        !unhung.part.tracks.some((track) => track.type === "joint" && track.bone === bone)), "hanging arms join the channels only when the shift turns the trunk");

    const reported = (part: IAutoMovieMotionHumanPreparedPart): string[] =>
      part.defaults.map(
        (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
      );
    const timing: readonly string[] = [
      "gaze.saccadeBase",
      "gaze.saccadeRate",
      "gaze.turnBase",
      "gaze.turnRate",
    ];
    assert.deepEqual(reported(headed.part), [
        "gaze.eyeShare",
        "gaze.headShare",
        "gaze.headDown",
        "gaze.headUp",
        ...timing,
      ], "a look the head may join reports the eyes', the head's shares and the timing");
    assert.deepEqual(reported(look(side(1), "eyes").part), ["gaze.eyeShare", ...timing], "the eyes alone report their share and the timing only");

    const halved = look(side(1), undefined, 0.5);
    assert.ok(halved.part.tracks.every(
        (track) =>
          track.type === "joint" &&
          track.start === 0 &&
          nclose(track.end, phases.end),
      ) &&
        nclose(
          twist(halved.at(contact), "chest"),
          twist(timed.at(contact), "chest") / 2,
          1e-6,
        ), "the look spans the action and a half peak halves the chest turn");

    // A quiet eye rests the gaze on the target its duration before the aimed
    // movement opens, an elite's longer, and reports that one reading.
    const aimed: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { delay: 2, approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const quiet = (level: "novice" | "elite") => {
      const skilled: IAutoMovieMotionHumanActionContext = {
        ...context,
        skill: humanSkillResolve({ type: "level", level }, "unit"),
      };
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanLook.at(skilled, {
          phases: aimed,
          start: "approach",
          end: "end",
          target: world(side(1)),
          recruit: "eyes",
          quiet: { opens: "approach", decisive: "contact" },
        }));
      return {
        gaze: AutoMovieMotionHumanVariation.anticipation(skilled, {}).gaze,
        from: Math.min(...part.tracks.map((track) => track.start)),
        on:
          part.events.find((event: IAutoMovieMotionEvent) => event.name === "gazeOn")!
            .time,
        variations: part.variations ?? [],
      };
    };
    const novice = quiet("novice");
    const elite = quiet("elite");
    const opens: number = aimed.time("approach");
    assert.ok(nclose(novice.on, opens - novice.gaze, 1e-9) &&
        nclose(elite.on, opens - elite.gaze, 1e-9) &&
        elite.from < novice.from &&
        novice.from < opens &&
        novice.variations.length === 1 &&
        novice.variations[0]!.value === novice.gaze, "a quiet eye is on the target its duration before the movement opens, an elite's longer");
  });
});

/**
 * A head tilt rolls the head toward one shoulder by a lateral flexion shared
 * half by the neck and half by the head, added to what the posture holds.
 *
 * On a trained m-average performer standing facing +Z, over a reach's phases
 * from `start` to `end`:
 *
 * 1. A roll of 10 degrees toward the left shoulder adds -5 degrees of
 *    abduction to the neck and -5 to the head (a left side bend is a negative
 *    abduction), and leaves their flexion and twist.
 * 2. A positive-angle roll toward the right mirrors it: +5 and +5. It
 *    displays the same posture as a negative roll using the default side.
 * 3. The part is one `layer`-stage modifier on the head named `look.tilt`
 *    with its window's instants, whose influence is the phases' influence
 *    over that window.
 * 4. A ranged roll uses its bounds at the novice and elite skill endpoints.
 *    Seeded scatter replays the same roll and changes with the seed, with the
 *    drawn degrees reported and split equally at the joints.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the split, the sign, the mirror and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Builds tilt parts through the owner and reads their modifiers' output.
 * @evidence contracts/development/testing.md#independent-expectations The cervical split is half the roll each by hand, with the side bend's sign from the joint axes.
 */
describe("look tilt", () => {
  test("A head tilt rolls the head toward one shoulder by a lateral flexion shared half by the neck and half by the head, added to what the posture holds", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    function tilted(
      roll: IAutoMovieMotionHumanLook.ITilt["roll"],
      performer: IAutoMovieMotionHumanActionContext = context,
      toward?: AutoMovieHumanSide,
    ): {
      part: IAutoMovieMotionHumanPreparedPart;
      posture: IAutoMovieMotionHumanPosture;
    } {
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanLook.tilt(performer, {
          phases,
          start: "start",
          end: "end",
          roll,
          ...(toward === undefined ? {} : { toward }),
        }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
        AutoMovieMotionHumanAuthoring.prepareResult(performer, {
          phases,
          base: preparedMotion.part(),
          parts: [part],
        }),
      );
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return {
        part,
        posture: read(phases.time("contact"), [], undefined, entry),
      };
    }
    function delta(
      posture: IAutoMovieMotionHumanPosture,
      bone: "neck" | "head",
      axis: 0 | 1 | 2,
    ): number {
      return (posture.joints[bone]?.[axis] ?? 0) - (entry.joints[bone]?.[axis] ?? 0);
    }

    const left = tilted(10);
    assert.ok(nclose(delta(left.posture, "neck", 1), -5) &&
        nclose(delta(left.posture, "head", 1), -5) &&
        nclose(delta(left.posture, "neck", 0), 0) &&
        nclose(delta(left.posture, "neck", 2), 0), "a roll to the left adds -5 degrees of abduction to the neck and the head");
    const right = tilted(10, context, "right");
    const reverse = tilted(-10);
    assert.ok(nclose(delta(right.posture, "neck", 1), 5) &&
        nclose(delta(right.posture, "head", 1), 5) &&
        nclose(delta(reverse.posture, "neck", 1), 5) &&
        nclose(delta(reverse.posture, "head", 1), 5), "a roll to the right mirrors it");
    assert.ok(left.part.tracks.length === 2 && left.part.tracks.every((track) =>
        track.type === "joint" && (track.bone === "neck" || track.bone === "head") &&
        track.blend === "add" && track.start === 0 && track.end === phases.end), "the tilt adds to the two cervical joints over its window");

    const range: IAutoMovieMotionHumanVariation.IRange = {
      key: "look.test.roll",
      novice: 16,
      elite: 8,
      unit: "degrees",
      source: { type: "provisional", missing: "an authored test range" },
    };
    const novice = tilted(range, {
      ...context,
      skill: { ...context.skill, axes: { ...context.skill.axes, path: 0 } },
    });
    const elite = tilted(range, {
      ...context,
      skill: { ...context.skill, axes: { ...context.skill.axes, path: 1 } },
    });
    assert.ok(nclose(delta(novice.posture, "neck", 1), -8) &&
        nclose(delta(elite.posture, "neck", 1), -4) &&
        left.part.variations.length === 0, "a roll range uses the skill endpoints and keeps an explicit roll fixed");
    function scatter(seed: string): ReturnType<typeof tilted> {
      return tilted(
        { ...range, scatter: [0.05, 0.05] },
        motionActionContext(body, {}, { seed }),
      );
    }
    const a = scatter("a");
    const b = scatter("b");
    const use: IAutoMovieMotionHumanVariation.IUse = a.part.variations![0]!;
    assert.ok(use.key === range.key &&
        !nclose(use.value, b.part.variations![0]!.value) &&
        nclose(use.value, scatter("a").part.variations![0]!.value) &&
        nclose(delta(a.posture, "neck", 1), -use.value / 2) &&
        nclose(delta(a.posture, "head", 1), -use.value / 2), "a seeded roll replays and its reported value is the sum of both joints' rolls");
  });
});

/**
 * Measures gaze planning and scaled phase timing through the authoring SDK.
 *
 * Scenarios:
 *
 * 1. A look at a face for the first second of a two-second window counts half.
 * 2. Each turn starts on the partner's face and the same seed replays the gaze.
 * 3. The approach scales with relative hip height and supplies an entered base.
 */
describe("sdk published mz", () => {
  test("Measures gaze planning and scaled phase timing through the authoring SDK", async () => {
    const face: IAutoMovieMotionTarget = {
      kind: "person",
      subject: "b",
      region: "face",
    };
    const layers: IAutoMovieMotionHumanGaze.ILayer[] = [
      { target: face, start: 0 },
      {
        target: { kind: "point", at: { x: 1, y: 1.6, z: 1 }, frame: "world" },
        start: 1,
      },
    ];
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanLook.share({ layers, start: 0, end: 2 })),
        0.5,
        0,
      ), "one of two seconds is on the partner");

    /** Plan both turns from the same stream. */
    function glances(): IAutoMovieMotionHumanGaze.ILayer[] {
      return requireMotionValue(AutoMovieMotionHumanLook.glances({
        subject: "a",
        turns: [
          { speaker: "a", start: 0, end: 4 },
          { speaker: "b", start: 4, end: 8 },
        ],
        partner: (): string => "b",
        random: AutoMovieEngineRandom.createRandom(
          AutoMovieEngineRandom.deriveSeed("glances"),
        ),
        eyes: 1.6,
      }));
    }

    const first: IAutoMovieMotionHumanGaze.ILayer[] = glances();
    assert.deepEqual(first
        .filter(
          ({ start }: IAutoMovieMotionHumanGaze.ILayer): boolean =>
            start === 0 || start === 4,
        )
        .map(
          ({
            start,
            target,
          }: IAutoMovieMotionHumanGaze.ILayer): IAutoMovieMotionHumanGaze.ILayer => ({
            start,
            target,
          }),
        ), [
        { start: 0, target: face },
        { start: 4, target: face },
      ], "both turns open with one gaze at the partner's face");
    assert.deepEqual(JSON.stringify(glances()), JSON.stringify(first), "same seed replays every layer exactly");

    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const scaled: IAutoMovieMotionHumanPhasesScaled = {
      type: "scaled",
      duration: 0.6,
      by: "hipHeight",
      reference: 0.92,
    };
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      {
        approach: scaled,
        release: 0,
      },
    ));
    assert.ok(nclose(
        phases.time("contact"),
        0.6 * Math.sqrt(body.measure.hipHeight / 0.92),
        1e-9,
      ), "the approach scales with the square root of relative hip height");

    assert.ok(AutoMovieMotionHumanBase.entered(context, { phases }).tracks.length > 0, "the scaled clock supplies an entered base with tracks");
  });
});
