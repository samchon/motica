import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionHumanWork,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanClearance,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanTrunk,
} from "../index";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";


/**
 * Fit head contact and clearance at preparation keys.
 *
 * Scenarios:
 *
 * 1. A left temple reaches the point of a reference neck bend.
 * 2. The head moves away from a wall far enough to keep an added 30 mm.
 * 3. Both preparations run a chain solve. Reading each fitted part in
 *    chronological, reverse and repeated order runs no further solve.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the temple point, wall margin and sampling work requirements.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public trunk and clearance commands, reads their parts through the evaluator and counts the action context's solve reports.
 * @evidence contracts/development/testing.md#independent-expectations Independently places a reference temple from a deliberately changed neck posture, measures a 30 mm wall margin over standing and requires zero playback work.
 */
describe("trunk clearance prepared work", () => {
  test("Fit head contact and clearance at preparation keys", async () => {
    const body = await humanFixtureBody("m-average");
    const region = body.surfaces.regions.templeLeft;
    const base = motionActionContext(body, {});
    const entry: IAutoMovieMotionHumanPosture = base.entry.posture;
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones([region.bone]);
    const headIndex: number = AutoMovieEngineBoneIndex[region.bone];
    function temple(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      const bone = bones.map(display(posture))[headIndex]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, region.point),
      );
    }
    const near: number = bones.map(display(entry))[headIndex]!.worldPosition.z + 0.15;
    const wall: IAutoMovieMotionHumanObstacle = {
      subject: "wall",
      footprint: [
        { x: -1, y: 0, z: near },
        { x: 1, y: 0, z: near },
        { x: 1, y: 0, z: near + 0.2 },
        { x: -1, y: 0, z: near + 0.2 },
      ],
      bottom: 0,
      top: 3,
    };
    const solved: string[] = [];
    const context: IAutoMovieMotionHumanActionContext = {
      ...base,
      obstacles: () => [wall],
      work: (work: IAutoMovieMotionHumanWork): void => {
        if (work.kind === "solve") solved.push(work.command);
      },
    };
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.6,
      hold: 0.5,
      release: 0.4,
    }));
    const held: number = (phases.time("contact") + phases.time("release")) / 2;
    const [flexion, abduction, twist] = entry.joints.neck ?? [0, 0, 0];
    const target: IAutoMovieVector3 = temple({
      ...entry,
      joints: { ...entry.joints, neck: [flexion, abduction + 5, twist] },
    });
    const head: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrunk.head(context, {
      phases,
      start: "start",
      time: "contact",
      holdEnd: "release",
      end: "end",
      goal: {
        effector: { type: "head", point: "templeLeft" },
        target: {
          type: "world",
          transform: {
            position: target,
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      },
    }));
    const subjects = [{ type: "obstacles" }] as const;
    const query = AutoMovieMotionHumanClearance.prepareQuery(context, {
      parts: ["head"],
      subjects,
    });
    const margin: number = requireMotionValue(query(entry, held))[0]!.distance + 0.03;
    const clearance: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanClearance.keep(context, {
      phases,
      parts: ["head"],
      subjects,
      start: "contact",
      end: "release",
      margin,
    }));
    assert.ok(solved.includes("AutoMovieMotionHumanTrunk.head") &&
        solved.includes("AutoMovieMotionHumanClearance.keep"), "both commands solve during preparation");
    const solveCount: number = solved.length;
    function readPart(
      part: IAutoMovieMotionHumanPreparedPart,
    ): (seconds: number) => IAutoMovieMotionHumanPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (seconds: number): IAutoMovieMotionHumanPosture =>
        evaluate(seconds, [], undefined, entry);
    }
    const readHead = readPart(head);
    const readClearance = readPart(clearance);
    const tolerance: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "contact.point",
    }).value;
    assert.ok(AutoMovieEngineVector3.distance(temple(readHead(held)), target) <= tolerance, "the displayed left temple meets its reference position");
    assert.ok(requireMotionValue(query(readClearance(held), held))[0]!.distance >= margin - 1e-4, "the displayed head opens the additional 30 mm wall clearance");
    for (const seconds of [0, held, phases.end, held, 0]) {
      readHead(seconds);
      readClearance(seconds);
    }
    assert.deepEqual(solved.length, solveCount, "sampling invokes no new solve");
  });
});

/**
 * Reach for a forehead hold with or without height recourse.
 *
 * Scenarios:
 *
 * 1. A reference neck bend gives a goal within reach of the spine and neck
 *    alone. The original goal 6 cm ahead and 3 cm below entry also stays
 *    joint-only when lowering is available.
 * 2. With the trunk and head joints locked, a goal 6 cm directly below the
 *    forehead needs 6 cm of lowering over the two planted feet.
 * 3. Both ends return to entry. Forward, reverse and shuffled reads agree.
 * 4. A metre-distant goal is refused on reach and a hand goal on effector.
 * 5. The joint-only part needs no root track and reports contact.point.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the reach, the untouched legs, the ramp, the sampling order, the refusals and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the part through the owner and reads its primitive's postures by forward kinematics.
 * @evidence contracts/development/testing.md#independent-expectations Locked joints leave a 60 mm vertical translation as the only way to reach the lower goal. Measures the displayed forehead, root drop and each ankle separately against the contact tolerance, and compares complete postures across read orders.
 */
describe("trunk head", () => {
  test("Reach for a forehead hold with or without height recourse", async () => {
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
      key: "contact.point",
    }).value;

    const legs: readonly AutoMovieHumanoidBone[] = [
      "leftUpperLeg",
      "leftLowerLeg",
      "leftFoot",
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
    ];
    const region = body.surfaces.regions.forehead;
    const demand = body.poseResolution.prepareBones([region.bone, ...legs]);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const standing = demand.map(display(entry));
    function bonesStay(
      posture: IAutoMovieMotionHumanPosture,
      locked: readonly AutoMovieHumanoidBone[],
    ): boolean {
      const placed = demand.map(display(posture));
      return locked.every((bone) => {
        const i = AutoMovieEngineBoneIndex[bone];
        return vclose(
          placed[i]!.worldPosition,
          standing[i]!.worldPosition,
          tolerance,
        );
      });
    }
    function foreheadOn(bones: IAutoMovieResolvedBones): IAutoMovieVector3 {
      const bone = bones[AutoMovieEngineBoneIndex[region.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, region.point),
      );
    }
    function forehead(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      return foreheadOn(demand.map(display(posture)));
    }
    function goal(
      point: IAutoMovieVector3,
      effector: IAutoMovieMotionHumanEffectorGoal["effector"] = {
        type: "head",
        point: "forehead",
      },
    ): IAutoMovieMotionHumanEffectorGoal {
      return {
        effector,
        target: {
          type: "world",
          transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
      };
    }
    function build(
      g: IAutoMovieMotionHumanEffectorGoal,
      recourse?: IAutoMovieMotionHumanTrunk.IHead["recourse"],
      placement: IAutoMovieMotionHumanActionContext = context,
    ): ReturnType<typeof AutoMovieMotionHumanTrunk.head> {
      return AutoMovieMotionHumanTrunk.head(placement, {
        phases,
        goal: g,
        start: "start",
        time: "contact",
        holdEnd: "release",
        end: "end",
        ...(recourse === undefined ? {} : { recourse }),
      });
    }

    function prepareRead(
      part: IAutoMovieMotionHumanPreparedPart,
      placement: IAutoMovieMotionHumanActionContext = context,
    ): (time: number) => IAutoMovieMotionHumanPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(placement, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(
        placement.body,
        motion,
      );
      return (time: number): IAutoMovieMotionHumanPosture =>
        evaluate(time, [], undefined, placement.entry.posture);
    }

    const start = forehead(entry);
    const [flexion, abduction, twist] = entry.joints.neck ?? [0, 0, 0];
    const target = forehead({
      ...entry,
      joints: { ...entry.joints, neck: [flexion + 5, abduction, twist] },
    });
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(build(goal(target)));
    const read = prepareRead(part);
    const hold = (phases.time("contact") + phases.time("release")) / 2;
    const held = read(hold);
    assert.ok(AutoMovieEngineVector3.distance(forehead(held), target) <= tolerance, "joint-only placement reaches the reference forehead");

    assert.ok(vclose(held.root, entry.root) &&
        nclose(held.yaw, entry.yaw) &&
        nclose(held.pitch, entry.pitch) &&
        nclose(held.roll, entry.roll) &&
        bonesStay(held, legs), "the root and legs stay at entry");

    const zero: IAutoMovieMotionHumanLimits.IRange = { minimum: 0, maximum: 0 };
    const locked: IAutoMovieMotionHumanLimits.IJoint = {
      flexion: zero,
      abduction: zero,
      twist: zero,
    };
    const rigid = AutoMovieMotionHumanBody.narrow(body, {
      spine: locked,
      chest: locked,
      neck: locked,
      head: locked,
    });
    const flat: readonly [number, number, number] = [0, 0, 0];
    const crouchContext: IAutoMovieMotionHumanActionContext = motionActionContext(
      rigid,
      {},
      {
        posture: {
          ...entry,
          joints: {
            ...entry.joints,
            spine: flat,
            chest: flat,
            neck: flat,
            head: flat,
          },
        },
      },
    );
    const entering: IAutoMovieResolvedBones = demand.map(
      crouchContext.entry.pose,
    );
    const depth: number = 0.06;
    const below: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      foreheadOn(entering),
      { x: 0, y: -depth, z: 0 },
    );
    const lowerGoal: IAutoMovieMotionHumanEffectorGoal = goal(below);
    const standingMiss: IAutoMovieMotionError = readMotionFinding(
      build(lowerGoal, undefined, crouchContext),
    );
    assert.ok(standingMiss?.kind === "reach" &&
        standingMiss.axis === "goal.target" &&
        typeof standingMiss.value === "number" &&
        nclose(standingMiss.value, depth, tolerance), `the locked chain misses by the goal's 60 mm drop (${standingMiss?.value} m)`);

    const lowered = prepareRead(
      requireMotionValue(build(lowerGoal, ["lower"], crouchContext)),
      crouchContext,
    )(hold);
    const displayLowered = AutoMovieMotionHumanPosture.prepareDisplay(rigid);
    const heldBones: IAutoMovieResolvedBones = demand.map(
      displayLowered(lowered),
    );
    const miss: number = AutoMovieEngineVector3.distance(
      foreheadOn(heldBones),
      below,
    );
    assert.ok(miss <= tolerance, `the displayed forehead reaches the lower goal (miss ${miss} m)`);
    const drop: number = crouchContext.entry.posture.root.y - lowered.root.y;
    assert.ok(nclose(drop, depth, tolerance), `the root lowers by the target drop (measured ${drop} m)`);
    for (const foot of ["leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[foot];
      const shift: number = AutoMovieEngineVector3.distance(
        entering[index]!.worldPosition,
        heldBones[index]!.worldPosition,
      );
      assert.ok(shift <= tolerance, `the displayed ${foot} ankle stays planted (shift ${shift} m)`);
    }

    const near: IAutoMovieVector3 = AutoMovieEngineVector3.add(start, {
      x: 0,
      y: -0.03,
      z: 0.06,
    });
    const nearPart: IAutoMovieMotionHumanPreparedPart = requireMotionValue(build(goal(near), ["lower"]));
    const nearHeld = prepareRead(nearPart)(hold);
    const nearMiss: number = AutoMovieEngineVector3.distance(
      forehead(nearHeld),
      near,
    );
    assert.ok(nearMiss <= tolerance, `the original near goal is reached (miss ${nearMiss} m)`);
    assert.ok(!nearPart.tracks.some((track) => track.type === "root") &&
        vclose(nearHeld.root, entry.root) &&
        bonesStay(nearHeld, legs), "lowering leaves the root and legs at entry when the joints can reach");

    for (const instant of ["start", "end"] as const) {
      const pose = read(phases.time(instant));
      assert.ok(vclose(pose.root, entry.root) && bonesStay(pose, [region.bone, ...legs]), `displayed pose at ${instant} matches entry`);
    }

    const seconds: readonly number[] = [
      0.1,
      0.3,
      0.6,
      0.85,
      1.1,
      1.3,
      1.45,
      phases.time("end"),
    ];
    const sample = (time: number): string => JSON.stringify(read(time));
    const forward = seconds.map(sample);
    const backward = [...seconds].reverse().map(sample).reverse();
    const order: readonly number[] = [3, 7, 0, 6, 2, 5, 1, 4];
    const shuffled = new Array<string>(seconds.length);
    for (const i of order) shuffled[i] = sample(seconds[i]!);
    assert.deepEqual(backward, forward, "backward sampling matches forward");
    assert.deepEqual(shuffled, forward, "shuffled sampling matches forward");

    const reach: IAutoMovieMotionError = readMotionFinding(
      build(goal(AutoMovieEngineVector3.add(start, { x: 0, y: 0, z: 1 }))),
    );
    assert.deepEqual([reach?.kind, reach?.axis], ["reach", "goal.target"], "a goal a metre ahead is refused as out of reach");
    const hand: IAutoMovieMotionError = readMotionFinding(
      build(goal(target, { type: "hand", side: "right" })),
    );
    assert.deepEqual([hand?.kind, hand?.axis], ["parameter", "goal.effector"], "a hand effector is refused");

    assert.ok(part.tracks.some((track) => track.type === "joint") &&
        !part.tracks.some((track) => track.type === "root"), "the joint-only part needs no root track");
    assert.deepEqual(part.defaults.map((use) => use.key), ["contact.point"], "the part reports contact.point");
  });
});

/**
 * Check head contact and clearance against the partner's displayed skull.
 *
 * Scenarios:
 *
 * 1. Two stationary partners have coincident foreheads. The actor's trunk
 *    and head joints are locked. The point's miss is zero, and the head
 *    shapes occupy the same volume. The contact is refused on its overlap.
 * 2. A goal frozen at a delayed opening remains reachable when the heads
 *    coincide at contact. Clearance reads the later skull and refuses it.
 * 3. A live target with a clear skull shares one displayed head read at each
 *    hold key. Reading the prepared part out of order needs no partner reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Distinguishes the frozen goal time, actual clearance time and sampled part.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public Trunk.head command with a counted partner reader, then reads the prepared part through the evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Identical bodies with the same posture have coincident colliders. Sliding the partner along its forehead normal and applying the opposite goal offset preserves the point while separating the colliders.
 */
describe("trunk head partner clearance", () => {
  test("Check head contact and clearance against the partner's displayed skull", async () => {
    const body = await humanFixtureBody("m-average");
    const bounds: IAutoMovieMotionHumanLimits.IRange = { minimum: 0, maximum: 0 };
    const locked: IAutoMovieMotionHumanLimits.IJoint = {
      flexion: bounds,
      abduction: bounds,
      twist: bounds,
    };
    const rigid = AutoMovieMotionHumanBody.narrow(body, {
      spine: locked,
      chest: locked,
      upperChest: locked,
      neck: locked,
      head: locked,
    });
    const initial = motionActionContext(body, {}).entry.posture;
    const rest: readonly [number, number, number] = [0, 0, 0];
    const posture: IAutoMovieMotionHumanPosture = {
      ...initial,
      joints: {
        ...initial.joints,
        spine: rest,
        chest: rest,
        upperChest: rest,
        neck: rest,
        head: rest,
      },
    };
    const context = motionActionContext(
      rigid,
      {},
      {
        posture,
        partners: [
          {
            subject: "partner",
            body: rigid,
            plan: { end: 2, events: [], contacts: [], posture: () => posture },
          },
        ],
      },
    );
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.4,
      hold: 0.4,
      release: 0.4,
    }));
    const refused: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanTrunk.head(context, {
        phases,
        start: "start",
        time: "contact",
        holdEnd: "release",
        end: "end",
        goal: {
          effector: { type: "head", point: "forehead" },
          target: { type: "site", entity: "partner", site: "forehead" },
          align: "contact",
        },
      }),
    );
    assert.ok(refused?.kind === "reach" &&
        refused.axis === "goal.target" &&
        typeof refused.value === "number" &&
        refused.value > AutoMovieEngineFilmTolerance.SELF &&
        refused.reason.includes("the head colliders still overlap"), "the exact forehead point is refused on the head-pair overlap");

    const filmOffset: number = 1.5;
    const delay: number = 0.125;
    const separation: number = 0.5;
    const forehead = rigid.surfaces.regions.forehead;
    const bone = rigid.poseResolution
      .prepareBones([forehead.bone])
      .map(context.entry.pose)[AutoMovieEngineBoneIndex[forehead.bone]]!;
    const { normal } =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        forehead,
      )(bone);
    const apart: IAutoMovieMotionHumanPosture = {
      ...posture,
      root: AutoMovieEngineVector3.addScaled(
        posture.root,
        AutoMovieEngineVector3.normalize(normal),
        separation,
      ),
    };
    const reads: number[] = [];
    const bindings: string[] = [];
    const demands: (readonly AutoMovieHumanoidBone[] | undefined)[] = [];
    function setup(
      partnerAt: (film: number) => IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanActionContext {
      const base = motionActionContext(
        rigid,
        {},
        {
          offset: filmOffset,
          posture,
          partners: [
            {
              subject: "partner",
              body: rigid,
              plan: {
                end: 4,
                events: [],
                contacts: [],
                posture: (film: number): IAutoMovieMotionHumanPosture => {
                  reads.push(film);
                  return partnerAt(film);
                },
              },
            },
          ],
        },
      );
      return {
        ...base,
        performer(subject: string): IAutoMovieMotionHumanPerformerReader {
          bindings.push(subject);
          const partner: IAutoMovieMotionHumanPerformerReader =
            base.performer(subject);
          return {
            ...partner,
            prepareBones(
              requested?: readonly AutoMovieHumanoidBone[],
            ): (film: number) => IAutoMovieResolvedBones {
              demands.push(requested);
              return partner.prepareBones(requested);
            },
          };
        },
      };
    }
    const liveContext = setup(() => apart);
    const hold: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(liveContext, {
      approach: 0.4,
      hold: 0.55,
      release: 0.4,
    }));
    const contact: number = hold.time("contact");
    const release: number = hold.time("release");
    const window = {
      phases: hold,
      start: "start",
      time: "contact",
      holdEnd: "release",
      end: "end",
    } as const;
    const goal = {
      effector: { type: "head", point: "forehead" },
      target: { type: "site", entity: "partner", site: "forehead" },
      offset: {
        position: { x: 0, y: -separation, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      delay,
    } as const;
    const frozen: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanTrunk.head(
        setup((film: number) => film < filmOffset ? apart : posture),
        { ...window, goal: { ...goal, track: "frozen" } },
      ),
    );
    assert.ok(frozen?.reason.includes("the head colliders still overlap") === true &&
        reads.length === 2 &&
        nclose(reads[0]!, filmOffset - delay, 1e-9) &&
        nclose(reads[1]!, filmOffset + contact, 1e-9), "the delayed frozen target still refuses the actual overlapping heads");
    reads.length = 0;
    bindings.length = 0;
    demands.length = 0;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrunk.head(liveContext, { ...window, goal }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(liveContext, {
      phases: hold,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(rigid, motion);
    for (const seconds of [release, contact, (contact + release) / 2, contact])
      evaluate(seconds, [], undefined, posture);
    assert.deepEqual({ bindings, demands, readCount: reads.length }, { bindings: ["partner"], demands: [["head"]], readCount: 7 }, "one partner binding, one skull demand and seven displayed reads");
    assert.ok(reads.length === 7 &&
        reads.every(
          (film: number, i: number): boolean =>
            nclose(film, filmOffset + contact + (i * (release - contact)) / 6, 1e-9),
        ), "one displayed skull at each of the seven exact hold keys");
  });
});

/**
 * Reach a forehead goal by rising over both forefoot pivots.
 *
 * Scenarios:
 *
 * 1. A reference heel raise lifts the locked trunk's forehead more than
 *    25 mm. The standing chain alone refuses the same world target.
 * 2. The rise recourse reaches the reference forehead and keeps both
 *    displayed toe joints within the plant slip bound.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the constrained reach and foot-placement requirements.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Trunk.head and evaluates its public prepared part on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations Derives the reference lift from the displayed ankle-to-toe lever under a rigid 15-degree rotation, then checks the forehead and both pivot positions independently.
 */
describe("trunk head rise", () => {
  test("Reach a forehead goal by rising over both forefoot pivots", async () => {
    const body = await humanFixtureBody("m-average");
    const bounds: IAutoMovieMotionHumanLimits.IRange = { minimum: 0, maximum: 0 };
    const locked: IAutoMovieMotionHumanLimits.IJoint = {
      flexion: bounds,
      abduction: bounds,
      twist: bounds,
    };
    const rigid = AutoMovieMotionHumanBody.narrow(body, {
      spine: locked,
      chest: locked,
      upperChest: locked,
      neck: locked,
      head: locked,
    });
    const initial = motionActionContext(body, {}).entry.posture;
    const rest: readonly [number, number, number] = [0, 0, 0];
    const posture: IAutoMovieMotionHumanPosture = {
      ...initial,
      joints: {
        ...initial.joints,
        spine: rest,
        chest: rest,
        upperChest: rest,
        neck: rest,
        head: rest,
      },
    };
    const context = motionActionContext(rigid, {}, { posture });
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.4,
      hold: 0.4,
      release: 0.4,
    }));
    const display = AutoMovieMotionHumanPosture.prepareDisplay(rigid);
    const bones = rigid.poseResolution.prepareBones([
      "head",
      "leftFoot",
      "rightFoot",
      "leftToes",
      "rightToes",
    ]);
    const entry: IAutoMovieResolvedBones = bones.map(display(posture));
    const region = rigid.surfaces.regions.forehead;
    function forehead(pose: IAutoMovieResolvedBones): IAutoMovieVector3 {
      const head = pose[AutoMovieEngineBoneIndex[region.bone]]!;
      return AutoMovieEngineVector3.add(
        head.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(head.worldRotation, region.point),
      );
    }
    const sides = ["left", "right"] as const;
    const lifted = sides.map((side): IAutoMovieVector3 => {
      const ankle = entry[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      const pivot = entry[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition;
      const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        ankle.worldRotation,
        { x: 1, y: 0, z: 0 },
      );
      const lever: IAutoMovieVector3 =
        AutoMovieEngineVector3.subtract(ankle.worldPosition, pivot);
      const turn = AutoMovieEngineQuaternion.prepareAxisAngle(axis)(15);
      return AutoMovieEngineVector3.subtract(
        AutoMovieEngineQuaternion.rotateVector(turn, lever),
        lever,
      );
    });
    const raise: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(lifted[0]!, lifted[1]!),
      0.5,
    );
    const position: IAutoMovieVector3 =
      AutoMovieEngineVector3.add(forehead(entry), raise);
    function headAt(recourse?: readonly "rise"[]): ReturnType<typeof AutoMovieMotionHumanTrunk.head> {
      return AutoMovieMotionHumanTrunk.head(context, {
        phases,
        start: "start",
        time: "contact",
        holdEnd: "release",
        end: "end",
        goal: {
          effector: { type: "head", point: "forehead" },
          target: {
            type: "world",
            transform: {
              position,
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
        },
        ...(recourse === undefined ? {} : { recourse }),
      });
    }
    const standing: IAutoMovieMotionError = readMotionFinding(headAt());
    assert.ok(raise.y > 0.025 && standing?.kind === "reach" && standing.axis === "goal.target", "standing cannot reach the raised forehead goal");
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [requireMotionValue(headAt(["rise"]))],
    }));
    const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(rigid, motion);
    const at: number = (phases.time("contact") + phases.time("release")) / 2;
    const shown: IAutoMovieResolvedBones = bones.map(
      display(evaluate(at, [], undefined, posture)),
    );
    const tolerance: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "contact.point",
    }).value;
    assert.ok(AutoMovieEngineVector3.distance(forehead(shown), position) <= tolerance, "the displayed forehead reaches the reference heel raise");
    for (const side of sides) {
      const pivot: number = AutoMovieEngineBoneIndex[`${side}Toes`];
      assert.ok(AutoMovieEngineVector3.distance(
          shown[pivot]!.worldPosition,
          entry[pivot]!.worldPosition,
        ) <= AutoMovieEngineFilmTolerance.SLIP, `the ${side} toe joint stays at its planted pivot`);
    }
  });
});

/**
 * Every documented trunk refusal names its kind and axis, gives a range where
 * one exists, and says its fix in one sentence.
 *
 * On a trained m-average performer standing facing +Z, over a reach's phases
 * from `start` to `end`:
 *
 * 1. A lean of 0 degrees is refused on `angle`, open above 0.
 * 2. A lean with `toward` and no `angle` is refused on `angle`; one with an
 *    `angle` and no `toward` on `toward`.
 * 3. A lean with no direction, no angle and no goal is refused on `toward`.
 * 4. A spine-share lean of 120 degrees forward, past the lumbar and thoracic
 *    joints' flexion, is refused on `angle` with a positive feasible maximum
 *    below 120.
 * 4b. An `ankles`-share tip of 80 degrees forward, past the planted ankles'
 *    dorsiflexion, is refused on `angle` with that room as the feasible
 *    maximum.
 * 5. A crouch with a negative depth is refused on `depth`, and one with a
 *    negative pitch on `pitch`. A knee crouch of 175 degrees with flat heels,
 *    whose thigh passes the hip's flexion range, is refused on
 *    `depth.degrees` with a feasible maximum below 175, and a knee crouch with
 *    a travel back on `back`.
 * 6. A bow of 0 degrees is refused on `angle`; a bow of 170 degrees, past the
 *    hip flexion the planted legs leave, is refused on `angle` with a
 *    feasible maximum below 170.
 * 7. The act's lean for a foot goal is refused on `leans[0].goal.effector`.
 * 8. The act's lean for a hand goal 3 m away is refused as `reach` on
 *    `leans[0].goal.target`, with `value` 0 and a feasible offset along the
 *    goal's line open below and negative: the goal must come nearer.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each refusal's kind, axis and range.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the refused parts through the owner and reads the refusals.
 * @evidence contracts/development/testing.md#independent-expectations Each request lies outside the documented domain by construction: a non-positive angle, a missing pair, past a joint's range, or beyond the arm.
 */
describe("trunk refusal", () => {
  test("Every documented trunk refusal names its kind and axis, gives a range where one exists, and says its fix in one sentence", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const window = { phases, start: "start", end: "end" } as const;
    function refused(
      title: string,
      build: () => ReturnType<typeof AutoMovieMotionHumanTrunk.lean>,
      kind: string,
      axis: string,
      below?: number,
      short?: true,
    ): void {
      const error: IAutoMovieMotionError = readMotionFinding(build());
      assert.deepEqual([error?.kind, error?.axis], [kind, axis], title);
      assert.ok(error !== null &&
          error.fix.length > 0 &&
          !error.fix.includes(". ") &&
          (below === undefined ||
            (error.feasible?.kind === "range" &&
              error.feasible.maximum !== null &&
              error.feasible.maximum > 0 &&
              error.feasible.maximum < below)) &&
          (short === undefined ||
            (error.value === 0 &&
              error.feasible?.kind === "range" &&
              error.feasible.minimum === null &&
              error.feasible.maximum !== null &&
              error.feasible.maximum < 0)), `${title}: one fix sentence and the feasible range`);
    }
    const forward = { type: "heading", azimuth: 0 } as const;

    refused(
      "a lean of 0 degrees is refused on angle",
      () =>
        AutoMovieMotionHumanTrunk.lean(context, {
          ...window,
          toward: forward,
          angle: 0,
        }),
      "parameter",
      "angle",
    );
    refused(
      "a direction without an angle is refused on angle",
      () =>
        AutoMovieMotionHumanTrunk.lean(context, { ...window, toward: forward }),
      "parameter",
      "angle",
    );
    refused(
      "an angle without a direction is refused on toward",
      () => AutoMovieMotionHumanTrunk.lean(context, { ...window, angle: 10 }),
      "parameter",
      "toward",
    );
    refused(
      "a lean with nothing to lean by is refused on toward",
      () => AutoMovieMotionHumanTrunk.lean(context, { ...window }),
      "parameter",
      "toward",
    );
    refused(
      "a spine lean past the spinal joints' flexion is refused on angle with its range",
      () =>
        AutoMovieMotionHumanTrunk.lean(context, {
          ...window,
          toward: forward,
          angle: 120,
          share: "spine",
        }),
      "parameter",
      "angle",
      120,
    );
    refused(
      "a tip about the ankles past their dorsiflexion is refused on angle with its room",
      () =>
        AutoMovieMotionHumanTrunk.lean(context, {
          ...window,
          toward: forward,
          angle: 80,
          share: "ankles",
        }),
      "parameter",
      "angle",
      80,
    );
    refused(
      "a negative crouch depth is refused on depth",
      () =>
        AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: -0.1,
          pitch: 10,
        }),
      "parameter",
      "depth",
    );
    refused(
      "a negative crouch pitch is refused on pitch",
      () =>
        AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: 0.1,
          pitch: -10,
        }),
      "parameter",
      "pitch",
    );
    refused(
      "a knee crouch past the hip's flexion range is refused on depth.degrees with the deepest knee flexion",
      () =>
        AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: { type: "knee", degrees: 175 },
          pitch: 0,
        }),
      "parameter",
      "depth.degrees",
      175,
    );
    refused(
      "a knee crouch with a travel back is refused on back",
      () =>
        AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: { type: "knee", degrees: 100 },
          pitch: 0,
          back: 0.05,
        }),
      "parameter",
      "back",
    );
    refused(
      "a bow of 0 degrees is refused on angle",
      () => AutoMovieMotionHumanTrunk.bow(context, { ...window, angle: 0 }),
      "parameter",
      "angle",
    );
    refused(
      "a bow past the hips' flexion is refused on angle with its range",
      () => AutoMovieMotionHumanTrunk.bow(context, { ...window, angle: 170 }),
      "parameter",
      "angle",
      170,
    );
    const world = (x: number, y: number, z: number) =>
      ({
        type: "world",
        transform: {
          position: { x, y, z },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      }) as const;
    refused(
      "the act's lean for a foot goal is refused on the effector",
      () =>
        AutoMovieMotionHumanTrunk.within(context, {
          leans: [
            {
              goal: {
                effector: { type: "foot", side: "right" },
                target: world(0, 0, 0.5),
              },
              start: 0.2,
              time: 0.6,
              end: 1.4,
            },
          ],
        }),
      "parameter",
      "leans[0].goal.effector",
    );
    refused(
      "the act's lean for a hand goal beyond any hinge is refused as reach",
      () =>
        AutoMovieMotionHumanTrunk.within(context, {
          leans: [
            {
              goal: {
                effector: { type: "hand", side: "right" },
                target: world(0, 1.2, 3),
              },
              start: 0.2,
              time: 0.6,
              end: 1.4,
            },
          ],
        }),
      "reach",
      "leans[0].goal.target",
      undefined,
      true,
    );
  });
});

/**
 * The crouch sinks the hips by its depth into planted legs, the bow pitches the
 * body above the hips by its angle with the hips kept, and counterbalance
 * leaves the balanced standing root and both displayed ankles in place while
 * keeping the two authored ground plants over the full act.
 *
 * On a trained m-average performer standing at the origin facing +Z, over a
 * reach's phases from `start` to `end` with the default ramps, read at
 * `contact` on the plateau:
 *
 * 1. A crouch of 0.1 m with no inclination lowers the hips by 0.1 m and leaves
 *    their floor point; both legs are planted at the feet the entry shows,
 *    within 0.1 mm.
 * 2. Its part is one primitive on the root, the trunk and both legs; with `legs:
 *    ["left"]` it claims only the left leg.
 * 3. A knee crouch of 100 degrees holds the hip joint over the ankle at the leg's
 *    height, shank x cos 28 + thigh x cos 72, within 1 mm; with the heels up at
 *    140 degrees, both heels lift 30 degrees about the toes' joint. Over legs
 *    held by joint angles alone (no leg goals), it plants each foot where those
 *    angles put the ankle, within 0.1 mm.
 * 4. That heels-up crouch, inclined 20 degrees, keeps a bodyweight squat's
 *    measured order (Zawadka et al. 2020): the pitch is the lowest pose's at
 *    0.66 of the rise and short of it at half, the heel's lift is its full 30
 *    at 0.88 and short of it at 0.7, and the hip joint is still above its
 *    lowest at 0.88. With equal shares the led inclination is the rhythm's
 *    inclination at that share (`HumanTrunkPose.incline`), which keeps the
 *    single-share crouch unchanged.
 * 5. A bow of 30 degrees adds 30 to the pitch and keeps the hips' place; with
 *    `back` of 0.04 m their floor point moves 0.04 m back.
 * 6. A bow weighs its angle by the influence: half at the rise's midpoint.
 * 7. Counterbalance on the balanced standing entry preserves the displayed
 *    root in all three coordinates and both displayed ankle positions. Both
 *    feet keep their full entered ground plant windows over the prepared act.
 * 8. A bow that prepares a movement starts earlier at elite than at novice
 *    proficiency. Both reach the authored pitch at the original peak time.
 * 9. A stated lean (10 degrees ahead at the hips with a 0.03 m shift) and a
 *    60 degree knee-depth crouch each write both legs, and composed over the
 *    stand's ground plants both feet keep their plant windows over the act.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the depth, the plants, the claims, the bow's pitch and travel, the weight, the counterbalance's shape and the plants a lean and a crouch hold.
 * @evidence contracts/development/testing.md#behavioral-verification Builds crouch, bow and counterbalance parts through the owner and reads their writers' postures.
 * @evidence contracts/development/testing.md#independent-expectations The hips' drop is the stated depth, the pitch the stated angle times the weight, and the plants the entry's ankles, all by hand.
 */
describe("trunk shape", () => {
  test("The crouch sinks the hips by its depth into planted legs, the bow pitches the body above the hips by its angle with the hips kept, and counterbalance leaves the balanced standing root and both displayed ankles in place while keeping the two authored ground plants over the full act", async () => {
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
    const window = { phases, start: "start", end: "end" } as const;
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones([
      "hips",
      "leftUpperLeg",
      "leftFoot",
      "rightFoot",
    ]);
    function position(posture: IAutoMovieMotionHumanPosture, bone: AutoMovieHumanoidBone) {
      return demand.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    }
    const hips = (posture: IAutoMovieMotionHumanPosture) => position(
      posture,
      "hips",
    );
    function reader(part: IAutoMovieMotionHumanPreparedPart, beneath = entry) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, beneath);
    }
    function written(part: IAutoMovieMotionHumanPreparedPart, time: number) {
      return reader(part)(time);
    }

    const crouch: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        ...window,
        depth: 0.1,
        pitch: 0,
      }));
    const low: IAutoMovieMotionHumanPosture = written(crouch, contact);
    assert.ok(nclose(hips(entry).y - hips(low).y, 0.1) &&
        nclose(hips(low).x, hips(entry).x) &&
        nclose(hips(low).z, hips(entry).z) &&
        vclose(position(low, "leftFoot"), context.entry.feet.left.ankle, 1e-4) &&
        vclose(position(low, "rightFoot"), context.entry.feet.right.ankle, 1e-4), "a crouch lowers the hips by its depth over their floor point, the legs planted at the entry's feet");
    const leftOnly: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        ...window,
        depth: 0.1,
        pitch: 0,
        legs: ["left"],
      }));
    assert.ok(crouch.tracks.some((track) => track.type === "root") &&
        crouch.tracks.some((track) => track.type === "limb" && track.limb === "rightLeg") &&
        leftOnly.tracks.some((track) => track.type === "limb" && track.limb === "leftLeg") &&
        !leftOnly.tracks.some((track) => track.type === "limb" && track.limb === "rightLeg"), "a crouch claims the root, the trunk and the legs it plants");

    // A knee crouch places the hip joints over the ankles from the leg's two
    // lengths: the shank tilted by the crouching ankle's 28 degrees, the thigh
    // by the rest of the knee's flexion.
    const kneeAngle: number = 100;
    const shankTilt: number = (28 * Math.PI) / 180;
    const thighTilt: number = ((kneeAngle - 28) * Math.PI) / 180;
    const kneeLow: IAutoMovieMotionHumanPosture = written(
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        ...window,
        depth: { type: "knee", degrees: kneeAngle },
        pitch: 0,
      })),
      contact,
    );
    const hipJoint = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      position(posture, "leftUpperLeg");
    assert.ok(nclose(
        hipJoint(kneeLow).y - position(kneeLow, "leftFoot").y,
        body.measure.shank * Math.cos(shankTilt) +
          body.measure.thigh * Math.cos(thighTilt),
        1e-3,
      ), "a knee crouch holds the hip joint at the leg's height over the ankle");
    // Legs held by joint angles alone: the feet are planted where that posture
    // puts the ankles, read by forward kinematics.
    const loose: IAutoMovieMotionHumanPosture = { ...entry, limbs: {} };
    const looseContext = motionActionContext(body, {}, { posture: loose });
    const looseKnee: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrunk.crouch(looseContext, {
      ...window,
      depth: { type: "knee", degrees: kneeAngle },
      pitch: 0,
    }));
    const looseLow = reader(looseKnee, loose)(contact);
    const looseAnkle = position(loose, "leftFoot");
    assert.ok(vclose(position(looseLow, "leftFoot"), looseAnkle, 1e-4), "a knee crouch over legs held by joint angles plants the feet where those angles put them");
    const heelsUp: IAutoMovieMotionHumanPosture = written(
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        ...window,
        depth: { type: "knee", degrees: 140, heels: "up" },
        pitch: 0,
      })),
      contact,
    );
    assert.ok(nclose(heelsUp.joints.leftToes?.[0] ?? 0, 30, 1e-9) &&
        nclose(heelsUp.joints.rightToes?.[0] ?? 0, 30, 1e-9), "heels up lift the heel 30 degrees about the toes' joint at the lowest pose");

    // The descent's measured order: the pelvis's tilt done at 0.66 of the rise
    // and the ankle's dorsiflexion (here the heel's lift) at 0.88, while the
    // knee still bends until the rise ends.
    const descent: number = 0.1 * phases.end;
    const ordered: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        ...window,
        depth: { type: "knee", degrees: 140, heels: "up" },
        pitch: 20,
      }));
    const readOrdered = reader(ordered);
    const at = (share: number): IAutoMovieMotionHumanPosture =>
      readOrdered(share * descent);
    const lowest: IAutoMovieMotionHumanPosture = readOrdered(contact);
    assert.ok(nclose(at(0.66).pitch, lowest.pitch, 1e-9) &&
        at(0.5).pitch - entry.pitch < lowest.pitch - entry.pitch - 1 &&
        nclose(at(0.88).joints.leftToes?.[0] ?? 0, 30, 1e-9) &&
        (at(0.7).joints.leftToes?.[0] ?? 0) < 30 - 1 &&
        hipJoint(at(0.88)).y > hipJoint(lowest).y + 1e-3, "the pelvis peaks at 0.66 and the ankle at 0.88 of the descent, the knee at its end");
    const inclination = lowest.pitch - entry.pitch +
      (lowest.joints.spine?.[0] ?? 0) - (entry.joints.spine?.[0] ?? 0) +
      (lowest.joints.chest?.[0] ?? 0) - (entry.joints.chest?.[0] ?? 0);
    assert.ok(nclose(inclination, 20, 1e-6), "the full descent distributes the requested twenty degrees across pelvis and spine");

    const bowed: IAutoMovieMotionHumanPosture = written(
      requireMotionValue(AutoMovieMotionHumanTrunk.bow(context, { ...window, angle: 30 })),
      contact,
    );
    const stepped: IAutoMovieMotionHumanPosture = written(
      requireMotionValue(AutoMovieMotionHumanTrunk.bow(context, {
        ...window,
        angle: 30,
        back: 0.04,
      })),
      contact,
    );
    assert.ok(nclose(bowed.pitch - entry.pitch, 30) &&
        vclose(hips(bowed), hips(entry), 1e-9) &&
        nclose(hips(entry).z - hips(stepped).z, 0.04) &&
        nclose(hips(stepped).x, hips(entry).x), "a bow pitches by its angle with the hips kept, and back moves them back");

    const rise: number = 0.1 * phases.end;
    assert.ok(nclose(
        written(
          requireMotionValue(AutoMovieMotionHumanTrunk.bow(context, { ...window, angle: 30 })),
          rise / 2,
        ).pitch - entry.pitch,
        15,
      ), "a bow is weighed by the influence");

    function preparation(anticipation: number): IAutoMovieMotionHumanPreparedPart {
      return requireMotionValue(AutoMovieMotionHumanTrunk.bow(
        {
          ...context,
          skill: {
            ...context.skill,
            axes: { ...context.skill.axes, anticipation },
          },
        },
        {
          phases,
          start: "contact",
          end: "end",
          angle: 30,
          rise: 0.2,
          fall: 0.1,
          prepares: "contact",
        },
      ));
    }
    const novice: IAutoMovieMotionHumanPreparedPart = preparation(0);
    const elite: IAutoMovieMotionHumanPreparedPart = preparation(1);
    const peak: number = contact + 0.2;
    assert.ok(elite.tracks[0]!.start < novice.tracks[0]!.start &&
        nclose(elite.tracks[0]!.start, contact - elite.variations![0]!.value) &&
        nclose(novice.tracks[0]!.start, contact - novice.variations![0]!.value) &&
        nclose(written(elite, peak).pitch - entry.pitch, 30) &&
        nclose(written(novice, peak).pitch - entry.pitch, 30), "a bow uses the reported lead to start earlier without moving its peak");

    const counter: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrunk.counterbalance(context, {
        ...window,
        time: "contact",
      }));
    const counterMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part({
        contacts: context.entry.supports.map((support) => ({
          ...support,
          start: 0,
          end: 1,
        })),
      }),
      parts: [counter],
    }));
    const readCounter = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      counterMotion,
    );
    const balanced: IAutoMovieMotionHumanPosture = readCounter(
      contact,
      [],
      undefined,
      entry,
    );
    assert.ok(vclose(balanced.root, entry.root) &&
        vclose(position(balanced, "leftFoot"), context.entry.feet.left.ankle, 1e-4) &&
        vclose(position(balanced, "rightFoot"), context.entry.feet.right.ankle, 1e-4), "counterbalance leaves the balanced standing root and ankle plants in place");
    assert.ok(context.entry.supports.every((support) =>
        counterMotion.contacts.some(
          ({ part, kind, start, end }) =>
            part === support.part && kind === "plant" && start === 0 && end === 1,
        ),
      ), "counterbalance keeps both standing plant windows whole");

    // A stated lean and a knee-depth crouch write both legs and keep both
    // entered plants over the span they write, so the stand's plants that
    // their leg tracks release return as theirs.
    const based = (part: IAutoMovieMotionHumanPreparedPart) =>
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part({
          contacts: context.entry.supports.map((support) => ({
            ...support,
            start: 0,
            end: 1,
          })),
        }),
        parts: [part],
      }));
    for (const [name, part] of [
      [
        "lean",
        requireMotionValue(AutoMovieMotionHumanTrunk.lean(context, {
          ...window,
          toward: { type: "heading", azimuth: 0 },
          angle: 10,
          share: "hips",
          shift: 0.03,
        })),
      ],
      [
        "knee crouch",
        requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
          ...window,
          depth: { type: "knee", degrees: 60 },
          pitch: 0,
        })),
      ],
    ] as const) {
      const legs: readonly string[] = part.tracks.flatMap((track) =>
        track.type === "limb" && track.limb.endsWith("Leg") ? [track.limb] : [],
      );
      assert.deepEqual([...legs].sort(), ["leftLeg", "rightLeg"], `${name} writes both legs`);
      const motion = based(part);
      for (const side of ["left", "right"] as const)
        assert.ok(
          motion.contacts.some(
            ({ part: foot, kind, start, end }) =>
              foot === `${side}Foot` && kind === "plant" && start === 0 && end === 1,
          ),
          `${name} keeps the ${side} foot's plant over the act`,
        );
    }
  });
});

/**
 * The act's lean keeps every hand goal within reach: the least forward hinge
 * about the hip joints that brings each goal within its margin of the arm's
 * reach while it is held, weighed by each goal's own ramps.
 *
 * On a trained m-average performer standing facing +Z, with the right
 * shoulder's place read by the trunk's forward kinematics, and each goal held
 * from 0.6 s to 1.0 s with ramps from 0.2 s and to 1.4 s:
 *
 * 1. A goal 0.25 m below the shoulder and 1.1 arm's lengths from it, straight
 *    ahead, with no margin of its own, is reached by the least hinge: on the
 *    hold the shoulder stands exactly the default margin's reach from the
 *    goal, the arm with its elbow flexed 30 degrees (`reach.margin`).
 * 2. The hip joints' midpoint does not move, so the legs keep their goals.
 * 3. The hinge is 0 at 0.2 s (the posture unchanged) and half its hold value
 *    at 0.4 s, the rise's midpoint.
 * 4. A goal already within reach keeps the standing pitch, root, shoulder
 *    and ankles in place, with both of the base's plant windows whole.
 * 5. A goal with a margin of 0.9 of the arm, one arm's length away, ends 0.9
 *    arm's lengths from the shoulder.
 * 6. Two goals take the larger hinge.
 * 7. The part reports `reach.margin` (30 degrees) when a goal states no
 *    margin, and no default when every goal states one.
 * 8. A goal that needs a hinge recruits the root. A goal that needs no hinge
 *    and an empty goal list add no tracks.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the least hinge, the fixed hips, the ramps, the margin, the combination and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the act's lean through the owner and reads its modifier's postures.
 * @evidence contracts/development/testing.md#independent-expectations The least hinge is where the shoulder-to-goal distance equals the allowed reach, read back by forward kinematics of the hinged trunk; the ramp's midpoint weight is one half by the minimum-jerk profile's symmetry.
 */
describe("trunk within", () => {
  test("The act's lean keeps every hand goal within reach: the least forward hinge about the hip joints that brings each goal within its margin of the arm's reach while it is held, weighed by each goal's own ramps", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", fixed: true, length: 1.4 }],
    }));
    const base: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
      contacts: context.entry.supports.map((support) => ({
        ...support,
        start: 0,
        end: 1,
      })),
    });
    const upper: number = body.measure.upperArm;
    const fore: number = body.measure.forearm;
    const arm: number = upper + fore;
    // The default margin keeps the elbow flexed 30 degrees (`reach.margin`,
    // Morrey et al. 1981): the shoulder and wrist then lie sqrt(u² + f² +
    // 2uf cos 30°) apart.
    const bent: number = Math.sqrt(
      upper * upper + fore * fore + 2 * upper * fore * Math.cos(Math.PI / 6),
    );

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones([
      "rightUpperArm",
      "leftUpperLeg",
      "rightUpperLeg",
      "leftFoot",
      "rightFoot",
    ]);
    function joint(
      posture: IAutoMovieMotionHumanPosture,
      bone: AutoMovieHumanoidBone,
    ): IAutoMovieVector3 {
      return bones.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    }
    const shoulder: IAutoMovieVector3 = joint(entry, "rightUpperArm");
    function goal(
      point: IAutoMovieVector3,
      margin?: IAutoMovieMotionHumanEffectorGoal["margin"],
    ): IAutoMovieMotionHumanEffectorGoal {
      return {
        effector: { type: "hand", side: "right" },
        target: {
          type: "world",
          transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
        ...(margin === undefined ? {} : { margin }),
      };
    }
    function ahead(distance: number, drop: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.add(shoulder, {
        x: 0,
        y: -drop,
        z: Math.sqrt(distance * distance - drop * drop),
      });
    }
    function prepare(
      goals: readonly IAutoMovieMotionHumanEffectorGoal[],
    ): IAutoMovieMotionHumanPrepared {
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanTrunk.within(context, {
          leans: goals.map(
            (
              g: IAutoMovieMotionHumanEffectorGoal,
            ): IAutoMovieMotionHumanTrunk.IWithinLean => ({
              goal: g,
              start: 0.2,
              time: 0.6,
              holdEnd: 1.0,
              end: 1.4,
            }),
          ),
        }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
      }));
    }
    function sample(
      motion: IAutoMovieMotionHumanPrepared,
    ): (seconds: number) => IAutoMovieMotionHumanPosture {
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (seconds: number): IAutoMovieMotionHumanPosture =>
        read(seconds, [], undefined, entry);
    }

    const far: IAutoMovieVector3 = ahead(1.1 * arm, 0.25);
    const farMotion: IAutoMovieMotionHumanPrepared = prepare([goal(far)]);
    const reached = sample(farMotion);
    const held: IAutoMovieMotionHumanPosture = reached(0.8);
    assert.ok(nclose(
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(far, joint(held, "rightUpperArm")),
        ),
        bent,
        1e-6,
      ), "on the hold the shoulder stands the default margin's bent reach from the goal");

    const hipMiddle = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      AutoMovieEngineVector3.prepareLerp(
        joint(posture, "leftUpperLeg"),
        joint(posture, "rightUpperLeg"),
      )(0.5);
    assert.ok(AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(hipMiddle(held), hipMiddle(entry)),
      ) <= 1e-9, "the hip joints' midpoint stays where it was");

    const hinge: number = held.pitch - entry.pitch;
    assert.ok(hinge > 0 &&
        nclose(reached(0.2).pitch, entry.pitch, 1e-9) &&
        AutoMovieEngineVector3.distance(reached(0.2).root, entry.root) <= 1e-9 &&
        nclose(reached(0.4).pitch - entry.pitch, hinge / 2, 1e-9), "the hinge is 0 at the window's opening and half at the rise's midpoint");

    const near: IAutoMovieVector3 = ahead(0.7 * arm, 0.25);
    const nearMotion: IAutoMovieMotionHumanPrepared = prepare([goal(near)]);
    assert.ok(context.entry.supports.every((support) =>
        nearMotion.contacts.some(
          ({ part, kind, start, end }) =>
            part === support.part && kind === "plant" && start === 0 && end === 1,
        ),
      ), "a goal within reach keeps both standing plant windows whole");
    const quiet: IAutoMovieMotionHumanPosture = sample(nearMotion)(0.8);
    assert.ok(nclose(quiet.pitch, entry.pitch, 1e-9) &&
        vclose(quiet.root, entry.root, 1e-9) &&
        vclose(joint(quiet, "rightUpperArm"), shoulder, 1e-9) &&
        vclose(joint(quiet, "leftFoot"), context.entry.feet.left.ankle, 1e-4) &&
        vclose(joint(quiet, "rightFoot"), context.entry.feet.right.ankle, 1e-4), "a goal within reach keeps the standing pitch, root, shoulder and ankles");

    const margined: IAutoMovieVector3 = ahead(arm, 0.25);
    const marginedMotion: IAutoMovieMotionHumanPrepared = prepare([
      goal(margined, { type: "share", share: 0.9 }),
    ]);
    const marginHeld: IAutoMovieMotionHumanPosture = sample(marginedMotion)(0.8);
    assert.ok(nclose(
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            margined,
            joint(marginHeld, "rightUpperArm"),
          ),
        ),
        0.9 * arm,
        1e-6,
      ), "a margin of 0.9 keeps the goal 0.9 arm's lengths from the shoulder");

    const both: IAutoMovieMotionHumanPosture = sample(
      prepare([goal(near), goal(far)]),
    )(0.8);
    assert.ok(nclose(both.pitch - entry.pitch, hinge, 1e-9), "two goals take the larger hinge");

    assert.ok(farMotion.defaults.length === 1 &&
        farMotion.defaults[0]!.key === "reach.margin" &&
        farMotion.defaults[0]!.value === 30 &&
        nearMotion.defaults[0]?.key === "reach.margin" &&
        marginedMotion.defaults.length === 0, "the part reports reach.margin only when a goal states no margin");
    assert.ok(farMotion.tracks.some((track) => track.type === "root") &&
        nearMotion.tracks.length === 0 &&
        prepare([]).tracks.length === 0, "only the goal that needs a hinge recruits tracks");
  });
});

/**
 * The act's lean carries a head point onto a goal by the least hinge about
 * the hip joints, the neck unused: a peek past a wall's end.
 *
 * On a trained m-average performer standing facing +Z, each goal held from
 * 0.6 s to 1.0 s with ramps from 0.2 s and to 1.4 s, the hip axis read as the
 * line through both hip joints:
 *
 * 1. A goal on the forehead's own circle about the hip axis, 20 degrees
 *    forward of where it stands, is reached by the least hinge: on the hold
 *    the forehead lies exactly the `contact.point` default from the goal
 *    (its tolerance), and short of the full 20 degrees.
 * 2. The neck and the head joints are as the posture before it held them.
 * 3. A goal that no hinge reaches (0.5 m beyond the forehead's circle) is
 *    refused with `reach` on `leans[0].goal.target`, `value` 0 and a feasible
 *    range open below whose maximum is negative: the goal must come nearer.
 * 4. The same goal moved by that maximum (a tenth of a millimetre further
 *    in) along the line from the forehead at the nearest hinge toward it is
 *    admitted.
 * 5. A foot goal is refused with `parameter` on `leans[0].goal.effector`.
 * 6. A head goal without a tolerance reports `contact.point` and no
 *    `reach.margin`.
 * 7. The sternum and upper back use the same contact bound on forward and
 *    backward hinges respectively.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the least hinge, the untouched neck, the refusal's feasible offset and its check, the effector refusal and the defaults report.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the act's lean through the owner and reads its modifier's postures and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The goal is placed by rotating the standing forehead about the hip axis, so the needed hinge is known; the feasible offset is checked by moving the goal by it and preparing again.
 */
describe("trunk within head", () => {
  test("The act's lean carries a head point onto a goal by the least hinge about the hip joints, the neck unused: a peek past a wall's end", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", fixed: true, length: 1.4 }],
    }));
    const tolerance: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "contact.point",
    }).value;

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones([
      "leftUpperLeg",
      "rightUpperLeg",
      body.surfaces.regions.forehead.bone,
      body.surfaces.regions.sternum.bone,
      body.surfaces.regions.upperBack.bone,
    ]);
    function joint(
      posture: IAutoMovieMotionHumanPosture,
      bone: AutoMovieHumanoidBone,
    ): { position: IAutoMovieVector3; rotation: { x: number; y: number; z: number; w: number } } {
      const read = demand.map(display(posture))[AutoMovieEngineBoneIndex[bone]]!;
      return { position: read.worldPosition, rotation: read.worldRotation };
    }
    function forehead(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      return surface(posture, "forehead");
    }
    function surface(
      posture: IAutoMovieMotionHumanPosture,
      site: "forehead" | "sternum" | "upperBack",
    ): IAutoMovieVector3 {
      const region = body.surfaces.regions[site];
      const frame = joint(posture, region.bone);
      return AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, region.point),
      );
    }
    function goal(
      point: IAutoMovieVector3,
      effector: IAutoMovieMotionHumanEffectorGoal["effector"] = {
        type: "head",
        point: "forehead",
      },
    ): IAutoMovieMotionHumanEffectorGoal {
      return {
        effector,
        target: {
          type: "world",
          transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
      };
    }
    function within(
      g: IAutoMovieMotionHumanEffectorGoal,
    ): ReturnType<typeof AutoMovieMotionHumanTrunk.within> {
      return AutoMovieMotionHumanTrunk.within(context, {
        leans: [{ goal: g, start: 0.2, time: 0.6, holdEnd: 1.0, end: 1.4 }],
      });
    }

    // The forehead turned forward about the hip axis (right joint to left).
    const left: IAutoMovieVector3 = joint(entry, "leftUpperLeg").position;
    const right: IAutoMovieVector3 = joint(entry, "rightUpperLeg").position;
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(left, right)(
      0.5,
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(left, right),
    );
    const rotation = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
    const start: IAutoMovieVector3 = forehead(entry);
    function turned(degrees: number, out: number = 0): IAutoMovieVector3 {
      const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        start,
        centre,
      );
      const radial: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.normalize(arm),
        out,
      );
      return AutoMovieEngineVector3.add(
        centre,
        AutoMovieEngineQuaternion.rotateVector(
          rotation(degrees),
          AutoMovieEngineVector3.add(arm, radial),
        ),
      );
    }

    for (const [name, site, pitch] of [
      ["chest", "sternum", 15],
      ["back", "upperBack", -15],
    ] as const) {
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        centre,
        AutoMovieEngineQuaternion.rotateVector(
          rotation(pitch),
          AutoMovieEngineVector3.subtract(surface(entry, site), centre),
        ),
      );
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [requireMotionValue(within(goal(target, { type: name })))],
      }));
      const pose = AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(
        0.8,
        [],
        undefined,
        entry,
      );
      assert.ok(Math.sign(pose.pitch - entry.pitch) === Math.sign(pitch) &&
          nclose(AutoMovieEngineVector3.distance(surface(pose, site), target), tolerance, 1e-6), name + " reaches its target in the permitted hinge direction");
    }

    const peek: IAutoMovieVector3 = turned(20);
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(within(goal(peek)));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const held = AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(
      0.8,
      [],
      undefined,
      entry,
    );
    const gap: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(forehead(held), peek),
    );
    assert.ok(nclose(gap, tolerance, 1e-6) && held.pitch - entry.pitch < 20, "on the hold the forehead lies the contact point from the goal, short of the full turn");
    assert.ok((["neck", "head"] as const).every(
        (bone: AutoMovieHumanoidBone): boolean =>
          JSON.stringify(held.joints[bone]) === JSON.stringify(entry.joints[bone]),
      ), "the neck and the head joints are untouched");

    const beyond: IAutoMovieVector3 = turned(20, 0.5);
    const refused: IAutoMovieMotionError = readMotionFinding(
      within(goal(beyond)),
    );
    const feasible = refused?.feasible;
    const maximum: number | null =
      feasible?.kind === "range" ? feasible.maximum : null;
    assert.ok(refused?.kind === "reach" &&
        refused.axis === "leans[0].goal.target" &&
        refused.value === 0 &&
        feasible?.kind === "range" &&
        feasible.minimum === null &&
        maximum !== null &&
        maximum < 0, "a goal no hinge reaches is refused with a negative feasible offset");
    // Moved by the offset along the line the refusal reports on: from the
    // forehead at the nearest hinge (20 degrees, on its circle) toward the goal.
    const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(beyond, peek),
    );
    const moved: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      beyond,
      AutoMovieEngineVector3.scale(toward, (maximum ?? 0) - 1e-4),
    );
    assert.ok(within(goal(moved)).success, "the goal moved by the feasible offset is admitted");

    const foot: IAutoMovieMotionError = readMotionFinding(
      within(goal(peek, { type: "foot", side: "right" })),
    );
    assert.deepEqual([foot?.kind, foot?.axis], ["parameter", "leans[0].goal.effector"], "a foot goal is refused");

    assert.deepEqual(part.defaults.map(
        (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
      ), ["contact.point"], "a head goal reports contact.point and no reach.margin");
  });
});

/**
 * A lean read at its arrival alone keeps the hinge it needed there for the rest
 * of its hold, as a handle gripped and held past the action keeps its pose: the
 * goal is not read again.
 *
 * On a trained m-average performer standing facing +Z, a right-hand goal 0.25 m
 * below the shoulder and 1.1 arm's lengths straight ahead, the lean rising from
 * 0.2 s to 0.6 s and held to 1.4 s, while the posture beneath it backs away
 * from the goal from 0.6 s on:
 *
 * 1. Backing at 0.3 m/s and read through its hold, the hinge at 1.2 s is larger
 *    than at 0.6 s, the goal farther from the shoulder.
 * 2. Read at 0.6 s alone (`read`), the hinge at 0.9 s and at 1.4 s is the one at
 *    0.6 s, and at 0.4 s half of it, the rise's midpoint.
 * 3. Once prepared, its samples from 0 s to 1.4 s read the posture beneath at no
 *    second, its two hinges solved at prepare; read through the hold, its
 *    samples read it only strictly inside the hold.
 * 4. Backing at 2.5 m/s, 2 m away by the hold's end, the goal lies beyond any
 *    hinge there: read through the hold it is refused (`reach` on
 *    `leans[0].goal.target`), read at 0.6 s alone it is admitted.
 */
describe("trunk within read", () => {
  test("A lean read at its arrival alone keeps the hinge it needed there for the rest of its hold, as a handle gripped and held past the action keeps its pose: the goal is not read again", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", fixed: true, length: 1.4 }],
    }));
    const arm: number = body.measure.upperArm + body.measure.forearm;
    const shoulder = body.poseResolution.prepareBones(["rightUpperArm"]).map(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const drop: number = 0.25;
    const distance: number = 1.1 * arm;
    const goal: IAutoMovieMotionHumanEffectorGoal = {
      effector: { type: "hand", side: "right" },
      target: {
        type: "world",
        transform: {
          position: AutoMovieEngineVector3.add(shoulder, {
            x: 0,
            y: -drop,
            z: Math.sqrt(distance * distance - drop * drop),
          }),
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    };
    const at: number = 0.6;
    const until: number = 1.4;

    // The lean's modifier, prepared on a posture beneath that backs away from
    // the goal at `speed` from `at`, and every second that posture was read.
    interface ILean {
      write: (seconds: number) => number;
      reads: number[];
    }
    function lean(
      speed: number,
      read: number | undefined,
    ): IAutoMovieResult<ILean, IAutoMovieMotionError, null> {
      const reads: number[] = [];
      const before: (seconds: number) => IAutoMovieMotionHumanPosture = (
        seconds: number,
      ): IAutoMovieMotionHumanPosture => {
        reads.push(seconds);
        return {
          ...entry,
          root: {
            ...entry.root,
            z: entry.root.z - speed * Math.max(0, seconds - at),
          },
        };
      };
      const one: IAutoMovieMotionHumanTrunk.IWithinLean = {
        goal,
        start: 0.2,
        time: at,
        holdEnd: until,
        end: until,
        ...(read === undefined ? {} : { readEnd: read }),
      };
      const moving = preparedMotion.part({
        tracks: [
          {
            type: "posture",
            name: "moving",
            slot: 0,
            over: false,
            start: 0,
            end: until,
            channels: ["root"],
            driven: ["root"],
            read: before,
          },
        ],
      });
      const owner = AutoMovieMotionHumanAuthoring.over(context, [moving]);
      const result: ReturnType<typeof AutoMovieMotionHumanTrunk.within> = AutoMovieMotionHumanTrunk.within(owner, { leans: [one] });
      if (!result.success) return result;
      const part: IAutoMovieMotionHumanPreparedPart = result.value;
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      reads.length = 0;
      return { ...result, value: {
        write: (seconds: number): number => evaluate(seconds, [], undefined, entry).pitch - entry.pitch,
        reads,
      } };
    }

    const followed: ILean = requireMotionValue(lean(0.3, undefined));
    const arrival: number = followed.write(at);
    assert.ok(arrival > 0 && followed.write(1.2) > arrival + 1e-6, "read through its hold, the hinge grows as the body backs away");

    const kept: ILean = requireMotionValue(lean(0.3, at));
    assert.ok(nclose(kept.write(at), arrival, 1e-12) &&
        nclose(kept.write(0.9), arrival, 1e-12) &&
        nclose(kept.write(until * (1 - Number.EPSILON)), arrival, 1e-12) &&
        nclose(kept.write(0.4), arrival / 2, 1e-9), "read at the arrival alone, the hinge holds the arrival's and rises to it");

    const seconds: readonly number[] = Array.from(
      { length: 15 },
      (_: unknown, i: number): number => i / 10,
    );
    const quiet: ILean = requireMotionValue(lean(0.3, at));
    for (const s of seconds) quiet.write(s);
    const busy: ILean = requireMotionValue(lean(0.3, undefined));
    for (const s of seconds) busy.write(s);
    assert.ok(quiet.reads.length === 0 && busy.reads.length === 0, "both fitted leans sample without rereading the moving body");

    const refused: IAutoMovieMotionError = readMotionFinding(lean(2.5, undefined));
    const admitted: boolean = lean(2.5, at).success;
    assert.deepEqual([refused.kind, refused.axis, admitted], ["reach", "leans[0].goal.target", true], "a goal out of reach by the hold's end is refused only when read there");
  });
});
