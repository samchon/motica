import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanApparatus,
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFlight,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";

/**
 * Pin the bilateral apparatus hold on its own clock.
 *
 * Scenarios:
 *
 * 1. Bar and still rings declare two grips. Pommel declares two palms and
 *    beam declares two feet. Each contact uses its own staged fixture site.
 * 2. The supports open at 0.5 s and hold to 1.5 s. Film offset, tempo and seed
 *    leave those cues fixed. Bar, rings and beam admit only terminal cuts.
 * 3. A bar plan can be read in either order without rereading its hold cue.
 * 4. Zero approach, zero hold and a site on the performer refuse before fit.
 */
describe("exercise apparatus hold plan", () => {
  /** Expected contact mode and continuation for one apparatus. */
  interface IRow {
    apparatus: AutoMovieMotionHumanApparatus.Apparatus;
    parts: readonly IAutoMovieMotionHumanPreparedContact["part"][];
    kind: IAutoMovieMotionHumanPreparedContact["kind"];
    keep?: "grip" | "stanceFoot";
  }

  /** The four fixture choices and the parts they support. */
  const ROWS: readonly IRow[] = [
    {
      apparatus: "bar",
      parts: ["leftHand", "rightHand"],
      kind: "grip",
      keep: "grip",
    },
    {
      apparatus: "rings",
      parts: ["leftHand", "rightHand"],
      kind: "grip",
      keep: "grip",
    },
    { apparatus: "pommel", parts: ["leftHand", "rightHand"], kind: "plant" },
    {
      apparatus: "beam",
      parts: ["leftFoot", "rightFoot"],
      kind: "plant",
      keep: "stanceFoot",
    },
  ];

  const SIDES: readonly AutoMovieHumanSide[] = ["left", "right"];

  const UNIT_SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

  /** Stage the apparatus around an entry already close to its support pose. */
  function occurrence(
    body: IAutoMovieMotionHumanBody,
    apparatus: AutoMovieMotionHumanApparatus.Apparatus,
    options: Pick<motionActionContext.IOptions, "seed" | "offset" | "tempo"> = {},
  ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IHold> {
    const overhead: boolean = apparatus === "bar" || apparatus === "rings";
    const entry: IAutoMovieMotionHumanPosture = motionActionContext(body, {})
      .entry.posture;
    const staged: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...entry,
          root: { ...entry.root, y: entry.root.y + 0.2 },
          joints: overhead
            ? {
                ...entry.joints,
                leftUpperArm: [170, 0, 0],
                rightUpperArm: [170, 0, 0],
              }
            : entry.joints,
          limbs: {},
        },
        supports: [],
      },
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      staged.entry.pose,
    );
    const sites: IAutoMovieAffordance[] = SIDES.map((side): IAutoMovieAffordance => ({
      id: side,
      kind: overhead ? "bar" : "surface",
      extent: null,
      frame: {
        translation:
          apparatus === "beam"
            ? bones[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition
            : AutoMovieMotionHumanHandFrame.prepareOfPose(
                body,
                side,
                overhead ? "grip" : "palm",
              )(staged.entry.pose).point,
        rotation: IDENTITY,
        scale: UNIT_SCALE,
      },
    }));
    const left: AutoMovieMotionHumanApparatus.ISite = {
      type: "site",
      entity: apparatus,
      site: "left",
    };
    const right: AutoMovieMotionHumanApparatus.ISite = {
      type: "site",
      entity: apparatus === "rings" ? "rightRing" : apparatus,
      site: "right",
    };
    const fixture: IAutoMovieMotionHumanProp = {
      subject: apparatus,
      fixed: true,
      frame: { position: ZERO, rotation: IDENTITY },
      points: {},
      affordances: apparatus === "rings" ? sites.slice(0, 1) : sites,
    };
    const props: readonly IAutoMovieMotionHumanProp[] =
      apparatus === "rings"
        ? [
            fixture,
            { ...fixture, subject: right.entity, affordances: sites.slice(1) },
          ]
        : [fixture];
    return motionActionContext(
      body,
      { apparatus, left, right, approach: 0.5, hold: 1 },
      {
        ...options,
        posture: staged.entry.posture,
        pose: staged.entry.pose,
        supports: [],
        props,
      },
    );
  }

  for (const row of ROWS)
    test(`Pin the bilateral ${row.apparatus} hold on its own clock`, async (): Promise<void> => {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IHold> =
        occurrence(body, row.apparatus);
      let timingReads: number = 0;
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanApparatus.hold({
          ...context,
          params: {
            ...context.params,
            get hold(): number {
              ++timingReads;
              return 1;
            },
          },
        }));
      const replay: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanApparatus.hold(
          occurrence(body, row.apparatus, { seed: "other", offset: 3, tempo: 2 }),
        ));
      for (const motion of [plan, replay]) {
        assert.deepEqual(motion.events.map(({ name }) => name), ["supported", "held"], `${row.apparatus} events`);
        assert.ok(nclose(motion.end, 1.5) &&
            nclose(motion.events[0]!.time, 0.5) &&
            nclose(motion.events[1]!.time, 1.5), `${row.apparatus} action-local seconds`);
        assert.deepEqual(motion.decisive, "supported", `${row.apparatus} decisive contact`);
        assert.deepEqual(motion.flights, 0, `${row.apparatus} recorded flights`);
        const sites: readonly IAutoMovieMotionHumanPreparedContact[] =
          motion.contacts.filter(({ support }) => support.kind === "prop");
        assert.deepEqual(sites.length, 2, `${row.apparatus} support count`);
        for (const [index, side] of SIDES.entries()) {
          const contact: IAutoMovieMotionHumanPreparedContact | undefined =
            sites.find(({ part }) => part === row.parts[index]);
          assert.deepEqual(contact?.kind, row.kind, `${row.apparatus} ${side} contact`);
          assert.deepEqual(contact?.support, {
              kind: "prop",
              subject: row.apparatus === "rings" && side === "right"
                ? "rightRing"
                : row.apparatus,
              point: side,
            }, `${row.apparatus} ${side} fixture`);
          assert.ok(contact !== undefined &&
              nclose(contact.start, 1 / 3) &&
              nclose(contact.end, 1), `${row.apparatus} ${side} window`);
        }
        assert.deepEqual(motion.interrupts, row.keep === undefined
            ? {}
            : {
                any: [
                  {
                    window: { start: "held", end: 1 },
                    kind: "inertialize",
                    entry: 0,
                    keep: [row.keep],
                  },
                ],
              }, `${row.apparatus} cut`);
      }

      if (row.apparatus === "bar") {
        const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
          AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
        const first: IAutoMovieMotionHumanPosture = read(
          0.75,
          [],
          undefined,
          context.entry.posture,
        );
        read(1.25, [], undefined, context.entry.posture);
        const again: IAutoMovieMotionHumanPosture = read(
          0.75,
          [],
          undefined,
          context.entry.posture,
        );
        assert.ok(vclose(first.root, again.root), "bar root replays after a later read");
        assert.deepEqual(timingReads, 1, "one fixed hold input read");
      }
    });

  test("refuses invalid hold timing and self-support on the bar", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IHold> =
      occurrence(body, "bar");
    for (const [props, axis] of [
      [{ approach: 0 }, "approach"],
      [{ hold: 0 }, "hold"],
      [
        { left: { type: "site", entity: context.subject, site: "palmLeft" } },
        "stances[0].holds[0].target",
      ],
    ] as const) {
      const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanApparatus.hold({
            ...context,
            params: { ...context.params, ...props },
      }));
      assert.deepEqual([refusal.kind, refusal.axis], ["parameter", axis], `${axis} refusal`);
    }
  });
});

/**
 * Compose the rope release and landing without changing their authored clock.
 *
 * Scenarios:
 * 1. The two rope grips end at release and the landing retains both plants.
 * 2. A window that ends before the same landing settles refuses.
 */
describe("exercise rope swing template plan", () => {
  /** A world target with a level frame. */
  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  test("Compose the rope release and landing without changing their authored clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const neutral: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const hips: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(neutral, {
      target: { type: "link", link: "hips" },
    })(0)).position;
    const pivot: IAutoMovieVector3 = {
      x: hips.x + 0.8,
      y: hips.y + 2,
      z: hips.z,
    };
    const radius: number = Math.hypot(0.8, 2);
    const gravity: number = AutoMovieEngineGravity.STANDARD;
    const speed: number = radius * Math.atan(0.8 / 2) * Math.sqrt(gravity / radius);
    const restHip: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
    const anchor: IAutoMovieMotionFrameTargetWorld = world(pivot);
    const landing: IAutoMovieMotionFrameTargetWorld = world({
      x: pivot.x + speed * Math.sqrt(0.5 / gravity) - restHip.z - body.upright.lean,
      y: pivot.y - radius - 0.25 - (restHip.y - 0.005),
      z: hips.z + restHip.x,
    });
    const timing: IAutoMovieMotionHumanFlight.ISwung = requireMotionValue(AutoMovieMotionHumanFlight.swung(
      neutral,
      { anchor, landing },
    ));
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      neutral.entry.pose,
    );
    function palm(side: "palmLeft" | "palmRight"): IAutoMovieVector3 {
      const frame = body.surfaces.regions[side];
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(frame)(
        bones[AutoMovieEngineBoneIndex[frame.bone]]!,
      );
    }
    const left: IAutoMovieVector3 = palm("palmLeft");
    const right: IAutoMovieVector3 = palm("palmRight");
    const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(right, left);
    const rope: IAutoMovieMotionHumanProp = {
      subject: "rope",
      points: {},
      frame: anchor.transform,
      affordances: [
        {
          kind: "bar",
          id: "grip",
          extent: null,
          length: AutoMovieEngineVector3.length(span),
          frame: {
            translation: AutoMovieEngineVector3.subtract(
              AutoMovieEngineVector3.prepareLerp(left, right)(0.5),
              pivot,
            ),
            rotation: AutoMovieEngineMath.rotationBetween(
              { x: 1, y: 0, z: 0 },
              span,
            ),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    };
    const params: AutoMovieMotionHumanApparatus.IRopeSwing = {
      anchor,
      landing,
      rope: { type: "site", entity: rope.subject, site: "grip" },
      release: timing.release,
      seconds: timing.duration,
    };
    const context = motionActionContext(body, params, { props: [rope] });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanApparatus.ropeSwing(
      context,
    ));
    assert.equal(plan.decisive, "release");
    assert.equal(
      plan.events.find(({ name }) => name === "release")?.time,
      params.release,
    );
    assert.equal(
      plan.events.find(({ name }) => name === "relax")?.time,
      params.seconds,
    );
    assert.deepEqual(
      plan.contacts.map(({ part, kind }) => [part, kind]),
      [
        ["leftHand", "grip"],
        ["rightHand", "grip"],
        ["leftFoot", "plant"],
        ["rightFoot", "plant"],
      ],
    );
    assert.ok(nclose(plan.contacts[0]!.end * plan.end, params.release));
    assert.equal(plan.contacts[2]!.end, 1);
    assert.deepEqual(plan.interrupts.stand?.[0]?.keep, ["stanceFoot"]);
    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanApparatus.ropeSwing({
          ...context,
          params: { ...params, seconds: timing.touchdown },
        }),
      ).axis,
      "end",
    );
  });
});

/**
 * Keep the settled trampoline contact at the authored recovery cut.
 *
 * Scenarios:
 * 1. Two flights publish ordered cues and shared final bed support.
 * 2. Ending the same bout before the last landing settles refuses.
 */
describe("exercise trampoline template plan", () => {
  test("Keep the settled trampoline contact at the authored recovery cut", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const height: number = standing.entry.feet.left.ankle.y -
      body.rest[AutoMovieEngineBoneIndex.leftFoot]!.y;
    const params: IAutoMovieMotionHumanFlight.IBed = {
      bed: { type: "root", entity: "bed" },
      stiffness: { linear: 5000, cubic: 40000 },
      keep: 0.5,
      push: 0.25,
      apex: 0.3,
      count: 2,
    };
    const entry = {
      props: [
        {
          subject: "bed",
          frame: {
            position: { x: 0, y: height, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          points: {},
        },
      ],
    };
    const staged = motionActionContext(body, params, entry);
    const { duration }: IAutoMovieMotionHumanFlight.IBounced =
      requireMotionValue(AutoMovieMotionHumanFlight.bounced(staged, params));
    const seconds: number = duration + 0.25;
    const context = motionActionContext(body, { ...params, seconds }, entry);
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanApparatus.trampolineBounce(context));
    assert.equal(plan.decisive, "relax");
    assert.equal(plan.events.find(({ name }) => name === "relax")?.time, seconds);
    assert.equal(plan.end, seconds);
    const flights = plan.events.filter(({ name }) =>
      /^(takeoff|apex|touchdown)/.test(name),
    );
    assert.deepEqual(
      flights.map(({ name }) => name),
      ["takeoff0", "apex0", "touchdown0", "takeoff1", "apex1", "touchdown1"],
    );
    assert.ok(flights.at(-1)!.time < seconds);
    assert.deepEqual(
      plan.contacts.filter(({ end }) => end === 1).map(({ part, support }) => [
        part,
        support,
      ]),
      [
        ["leftFoot", { kind: "prop", subject: "bed" }],
        ["rightFoot", { kind: "prop", subject: "bed" }],
      ],
    );
    assert.deepEqual(plan.interrupts.stand?.[0]?.keep, ["stanceFoot"]);
    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanApparatus.trampolineBounce({
          ...context,
          params: { ...context.params, seconds: duration / 2 },
        }),
      ).axis,
      "end",
    );
  });
});

/**
 * A placed crawl on a fixed, level rope retains its material holds as the hands advance.
 *
 * Scenarios:
 * 1. The public base command also prepares a hands-only course on its own clock.
 * 2. Both feet leave the floor, take distinct rope stations and remain held during each hand change.
 * 3. Both hands change stations, and the leading hand finishes at the authored distance.
 * 4. An explicit hanging continuation starts on the four existing material stations and advances directly.
 * 5. The continuation crosses the remaining distance and passes its hanging pose to the next action.
 * 6. Invalid entries, cuts, a different line, reverse travel and an unsupported bar are refused.
 *
 * The cases share one staged rope and one played take.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the physical hold transfers and terminal pose.
 * @evidence contracts/development/testing.md#behavioral-verification Places a mount, a continuing crawl and a holding successor through Chain and Performance. Checks typed refusals against the standing fixture and the continuation's placed entry.
 * @evidence contracts/development/testing.md#independent-expectations Checks the published stations, displayed grips, toes and ankle frames against the authored axis and film tolerances. Checks the seam's bone centers within a subframe and runs the public continuity verdict over four enclosing film frames.
 */
describe("rope monkey traverse", () => {
  /** Run an async preparation once and share its result across the cases. */
  function once<T>(prepare: () => Promise<T>): () => Promise<T> {
    let pending: Promise<T> | undefined;
    return (): Promise<T> => (pending ??= prepare());
  }

  const hands = ["leftHand", "rightHand"] as const;
  const hooks = ["leftFoot", "rightFoot"] as const;
  type Effector = typeof hands[number] | typeof hooks[number];
  const tolerance = AutoMovieEngineFilmTolerance.SITE;

  /** Hold the entered posture briefly, before and after the crawl. */
  function entered(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 0.35, fixed: true, event: false }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [],
    }));
  }

  /** The climber, the fixed rope and the crawl requests, staged once. */
  const stage = once(async () => {
    const body = await humanFixtureBody("m-average");
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const line: IAutoMovieVector3 = {
      x: 0,
      y: body.measure.shoulderHeight + body.measure.upperArm,
      z: body.measure.footLength,
    };
    const rope: IAutoMovieMotionHumanProp = {
      subject: "rope",
      fixed: true,
      frame: { position: origin, rotation: AutoMovieEngineQuaternion.identity() },
      points: {},
      affordances: [
        testAffordance("line", "bar", line, undefined, { length: 3.8 }),
        testAffordance("other", "bar", line, undefined, { length: 3.8 }),
      ],
    };
    const params: AutoMovieMotionHumanApparatus.IMonkeyTraverse = {
      rope: rope.subject,
      line: "line",
      along: 0.75,
    };
    const remaining: AutoMovieMotionHumanApparatus.IMonkeyTraverse = {
      ...params,
      entry: "hanging",
      along: 0.44,
    };
    const tilted: IAutoMovieMotionHumanProp = {
      ...rope,
      affordances: [
        testAffordance(
          "line",
          "bar",
          line,
          AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(10),
          { length: 3.8 },
        ),
      ],
    };
    const context = motionActionContext(body, params, { props: [rope] });
    return { body, origin, line, rope, tilted, params, remaining, context };
  });

  test("The base command prepares a hands-only course on its own clock, and invalid entries are refused", async () => {
    const { body, rope, tilted, params, remaining, context } = await stage();
    const handsOnly: Extract<
      ReturnType<typeof AutoMovieMotionHumanBase.prepareRopeTraverse>, { success: true }
    >["value"] = requireMotionValue(AutoMovieMotionHumanBase.prepareRopeTraverse(context, {
      ...params,
      kind: "traverse",
      style: "hang",
      along: 0.25,
    }));
    assert.ok(handsOnly.phases.time("grip") > 0);
    assert.deepEqual(handsOnly.base.contacts.filter(({ end }) => end === 1).map(({ part, kind }) =>
      ({ part, kind })).sort((a, b) => a.part.localeCompare(b.part)), [
      { part: "leftHand", kind: "grip" },
      { part: "rightHand", kind: "grip" },
    ]);
    const refusals = [
      {
        kind: "reach",
        axis: "line",
        context: motionActionContext(body, params, { props: [tilted] }),
      },
      {
        kind: "reach",
        axis: "line",
        context: motionActionContext(body, params, {
          props: [{ ...rope, fixed: false }],
        }),
      },
      {
        kind: "reach",
        axis: "line",
        context: motionActionContext(body, params, {
          props: [{ ...rope, point: () => () => undefined }],
        }),
      },
      {
        kind: "reach",
        axis: "along",
        context: { ...context, params: { ...params, along: 0 } },
      },
      {
        kind: "base",
        axis: "base",
        context: {
          ...context,
          entry: { ...context.entry, base: { kind: "hanging" as const } },
        },
      },
      { kind: "base", axis: "base", context: { ...context, params: remaining } },
    ];
    for (const expected of refusals) {
      const refusal: IAutoMovieMotionError = readMotionFinding(
        AutoMovieMotionHumanApparatus.monkeyTraverse(expected.context),
      );
      assert.equal(refusal.kind, expected.kind);
      assert.equal(refusal.axis, expected.axis);
    }
  });

  /** The mount, its hanging continuation and a holding successor, played once. */
  const play = once(async () => {
    const { body, origin, line, rope, params, remaining } = await stage();
    const subject = "climber";
    const take = new AutoMovieMotionHumanPerformance({
      seed: "monkey-traverse",
      performers: [{
        subject,
        body,
        at: origin,
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [rope],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "before",
        params: {},
        template: entered,
      }).play({
        name: "traverse",
        params,
        template: AutoMovieMotionHumanApparatus.monkeyTraverse,
      }).play({
        name: "continue",
        params: remaining,
        template: AutoMovieMotionHumanApparatus.monkeyTraverse,
      }).play({
        name: "after",
        params: {},
        template: entered,
      }).node,
    });
    assert.deepEqual(take.errors, []);
    const [, traverse, resumed, after] = take.segments(subject);
    assert.ok(
      traverse !== undefined && resumed !== undefined && after !== undefined,
    );
    const { motion, offset } = traverse;
    const shown = take.bones(subject);
    const grip = {
      leftHand: AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" }),
      rightHand: AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" }),
    };
    const feet = {
      leftFoot: AutoMovieEngineBoneIndex.leftToes,
      rightFoot: AutoMovieEngineBoneIndex.rightToes,
    };
    const displayed = new Map<number, IAutoMovieResolvedBones>();
    const ropeWindows = motion.contacts.filter(({ support }) =>
      support.kind === "prop" && support.subject === rope.subject,
    );

    /** The displayed bones at a traverse second, shared by every check. */
    function cached(t: number): IAutoMovieResolvedBones {
      const known = displayed.get(t);
      if (known !== undefined) return known;
      const pose = shown(offset + t);
      displayed.set(t, pose);
      return pose;
    }

    /** A hand's grip point or a foot's toes at a traverse second. */
    function read(part: Effector, t: number): IAutoMovieVector3 {
      const pose: IAutoMovieResolvedBones = cached(t);
      return part === "leftHand" || part === "rightHand"
        ? grip[part](pose).position
        : pose[feet[part]]!.worldPosition;
    }

    /** A point's distance from the rope's line. */
    function distanceToLine(point: IAutoMovieVector3): number {
      return Math.hypot(point.y - line.y, point.z - line.z);
    }

    return {
      body,
      line,
      rope,
      params,
      remaining,
      take,
      motion,
      offset,
      resumed,
      after,
      shown,
      feet,
      ropeWindows,
      read,
      distanceToLine,
    };
  });

  test("Both feet hook distinct stations and both hands advance, the leading hand to the authored distance", async () => {
    const {
      line,
      params,
      motion,
      offset,
      resumed,
      shown,
      feet,
      ropeWindows,
      read,
      distanceToLine,
    } = await play();
    const failures: string[] = [];
    const ends: number[] = [];
    for (const part of [...hands, ...hooks]) {
      const windows = ropeWindows.filter((contact) => contact.part === part);
      check(windows.length > 1, `${part} does not change stations`);
      check(windows.at(-1)?.end === 1, `${part} loses its terminal hold`);
      for (const [i, window] of windows.entries()) {
        const start = window.start * motion.end;
        const finish = window.end * motion.end;
        const middle = (start + finish) / 2;
        const point = read(part, middle);
        const firstFrame = Math.ceil((offset + start) * 30);
        const frames = Math.floor((offset + finish) * 30) - firstFrame + 1;
        const samples = [
          start,
          (start + middle) / 2,
          middle,
          (finish + middle) / 2,
          finish,
          ...Array.from({ length: Math.max(0, frames) }, (_, i) =>
            (firstFrame + i) / 30 - offset,
          ),
        ];
        const faults = samples.flatMap((time) => {
          const measured = read(part, time);
          const miss = distanceToLine(measured);
          const slip = AutoMovieEngineVector3.distance(measured, point);
          return miss > tolerance || slip > tolerance
            ? [{ time, measured, miss, slip }]
            : [];
        });
        if (faults.length > 0) {
          const worst = faults.reduce((a, b) =>
            Math.max(a.miss, a.slip) >= Math.max(b.miss, b.slip) ? a : b,
          );
          const { time, measured, miss, slip } = worst;
          failures.push(
            `${part} has ${faults.length} misses during [${start}, ${finish}] s. At ${time} s, it misses the line by ${miss} m and slips by ${slip} m: ${JSON.stringify(measured)}`,
          );
        }
        const prior = windows[i - 1];
        if (prior === undefined || part === "leftFoot" || part === "rightFoot") continue;
        const gap = (prior.end + window.start) / 2;
        check(prior.end < window.start, `${part} never releases for its advance`);
        const other = part === "leftHand" ? "rightHand" : "leftHand";
        for (const retained of [other, ...hooks])
          check(ropeWindows.some((contact) =>
            contact.part === retained && contact.start <= prior.end && window.start <= contact.end),
          `${retained} does not hold through ${part}'s release at ${gap * motion.end} s`);
        check(
          distanceToLine(read(part, gap * motion.end)) > tolerance,
          `${part} does not clear the rope during release at ${gap * motion.end} s`,
        );
      }
      const terminal = read(part, motion.end);
      if (part === "leftHand" || part === "rightHand") ends.push(terminal.x);
      check(
        AutoMovieEngineVector3.distance(terminal, read(part, motion.end - 0.01)) <= tolerance,
        `${part} jumps at the terminal key`,
      );
      const nextFrame = resumed.offset + 1 / 30 - offset;
      if (resumed.motion.contacts.some((contact) =>
        contact.part === part && contact.start === 0 && contact.end * resumed.motion.end >= 1 / 30))
        check(
          AutoMovieEngineVector3.distance(terminal, read(part, nextFrame)) <= tolerance,
          `${part} slips from its retained station in the successor's first frame`,
        );
    }
    const final = shown(resumed.offset);
    const left = final[feet.leftFoot]!.worldPosition;
    const right = final[feet.rightFoot]!.worldPosition;
    const hips = final[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const head = final[AutoMovieEngineBoneIndex.head]!.worldPosition;
    check(
      Math.abs(left.x - right.x) > tolerance,
      "the feet share a terminal station",
    );
    check(
      hips.y < line.y - tolerance && head.x > hips.x,
      "the terminal body is not suspended beneath the line with its head toward the travel",
    );
    check(
      Math.abs(Math.max(...ends) - params.along) <= tolerance,
      `the leading hand finishes at ${Math.max(...ends)} m instead of ${params.along} m`,
    );
    check(
      resumed.context.entry.base.kind === "hanging",
      `next base is ${resumed.context.entry.base.kind} instead of hanging`,
    );
    assert.deepEqual(failures, []);

    function check(result: boolean, description: string): void {
      if (!result) failures.push(description);
    }
  });

  test("The hanging continuation starts on the four stations, refuses invalid entries and passes its hanging pose on", async () => {
    const {
      body,
      rope,
      params,
      remaining,
      take,
      motion,
      offset,
      resumed,
      after,
      shown,
      ropeWindows,
      read,
      distanceToLine,
    } = await play();
    const failures: string[] = [];
    inspectResumed();
    assert.deepEqual(failures, []);

    function inspectResumed(): void {
      const opened: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IMonkeyTraverse> = {
        ...resumed.context,
        params: remaining,
      };
      const entry = opened.entry;
      const from = entry.from!;
      const cut = opened.offset - 0.02;
      const controls = [
        {
          kind: "reach",
          axis: "line",
          context: { ...opened, params: { ...remaining, line: "other" } },
        },
        {
          kind: "reach",
          axis: "along",
          context: {
            ...opened,
            params: { ...remaining, along: -remaining.along },
          },
        },
        {
          kind: "reach",
          axis: "along",
          context: { ...opened, params: { ...remaining, along: 1.9 } },
        },
        {
          kind: "base",
          axis: "base",
          context: {
            ...opened,
            entry: {
              ...entry,
              supports: entry.supports.filter(({ part }) => part !== "leftFoot"),
            },
          },
        },
        {
          kind: "base",
          axis: "base",
          context: {
            ...opened,
            entry: { ...entry, base: { kind: "airborne" as const } },
          },
        },
        {
          kind: "cut",
          axis: "cut",
          context: {
            ...opened,
            offset: cut,
            entry: {
              ...entry,
              time: cut,
              from: { ...from, share: (cut - from.offset) / from.motion.end },
            },
          },
        },
      ];
      for (const control of controls) {
        const refusal: IAutoMovieMotionError = readMotionFinding(
          AutoMovieMotionHumanApparatus.monkeyTraverse(control.context),
        );
        assert.equal(refusal.kind, control.kind);
        assert.equal(refusal.axis, control.axis);
      }
      check(
        resumed.offset === offset + motion.end,
        "the two courses do not meet at the natural end",
      );
      check(
        after.context.entry.base.kind === "hanging",
        "the continuation does not finish hanging",
      );
      check(
        resumed.motion.events.some(({ name }) => name === "move0"),
        "the continuation has no opening hand transfer",
      );
      check(resumed.motion.events.every(({ name }) =>
        !["grip", "leftOff", "hang", "turn", "hookLeft", "hookRight"].includes(name)),
      "the continuation replays a mount cue");
      check(resumed.motion.contacts.every(({ support }) =>
        support.kind === "prop" && support.subject === rope.subject),
      "the continuation places a contact away from the rope");

      const seam = shown(resumed.offset);
      const incoming = body.poseResolution.resolveMap(entry.pose);
      const subframe = 1 / (32 * 30);
      const around = [
        shown(resumed.offset - subframe),
        shown(resumed.offset + subframe),
      ];
      for (const bone of [
        "hips",
        "head",
        "leftFoot",
        "rightFoot",
        "leftToes",
        "rightToes",
      ] as const) {
        const index = AutoMovieEngineBoneIndex[bone];
        check(
          AutoMovieEngineVector3.distance(seam[index]!.worldPosition, incoming[index]!.worldPosition) <= tolerance,
          `${bone} shifts at the join`,
        );
        check(AutoMovieEngineQuaternion.angle(seam[index]!.worldRotation, incoming[index]!.worldRotation) <=
          AutoMovieEngineFilmTolerance.SITE_ATTITUDE * AutoMovieEngineQuaternion.DEG2RAD,
          `${bone} turns at the join`);
        for (const nearby of around)
          check(AutoMovieEngineVector3.distance(seam[index]!.worldPosition, nearby[index]!.worldPosition) <= AutoMovieEngineFilmTolerance.JUMP,
            `${bone} jumps within ${subframe} s of the join`);
      }
      const seamVerdict = AutoMovieMotionHumanVerdicts.read(take, 30, {
        start: resumed.offset - 2 / 30,
        end: resumed.offset + 2 / 30,
      });
      for (const finding of seamVerdict.findings.filter(({ check }) => check === "jump" || check === "turn"))
        failures.push(`${finding.where} fails ${finding.check} at ${finding.time} s: ${finding.value} exceeds ${finding.limit}`);

      const continuing = resumed.motion.contacts;
      const duration = resumed.motion.end;
      const rear = read("leftHand", motion.end).x < read("rightHand", motion.end).x
        ? "leftHand"
        : "rightHand";
      assert.deepEqual(
        continuing.filter(({ start, end }) => start === 0 && end === 0).map(
          ({ part }) => part,
        ),
        [rear],
      );
      const ahead: number[] = [];
      for (const part of [...hands, ...hooks]) {
        const stations = continuing.filter((window) => window.part === part);
        const previous = ropeWindows.find(
          (window) => window.part === part && window.end === 1,
        );
        assert.deepEqual(
          stations[0]?.support,
          previous?.support,
          `${part} changes material at the join`,
        );
        check(
          stations[0]?.start === 0,
          `${part} is absent from the opening stance`,
        );
        check(stations.at(-1)?.end === 1, `${part} leaves its terminal station`);
        for (const [index, station] of stations.entries()) {
          const start = resumed.offset + station.start * duration;
          const end = resumed.offset + station.end * duration;
          const point = read(part, (start + end) / 2 - offset);
          assert.ok(
            station.support.kind === "prop" && station.support.point !== undefined,
          );
          const material: ReturnType<AutoMovieMotionHumanPerformance["site"]> = take.site(
            station.support.subject,
            station.support.point,
          );
          const firstFrame = Math.ceil(30 * start);
          const frameCount = Math.max(0, Math.floor(30 * end) - firstFrame + 1);
          for (const time of [
            start,
            end,
            ...Array.from({ length: frameCount }, (_, i) => (firstFrame + i) / 30),
          ]) {
            const current = read(part, time - offset);
            check(
              distanceToLine(current) <= tolerance && AutoMovieEngineVector3.distance(current, point) <= tolerance,
              `${part} loses its station at ${time} s`,
            );
            check(
              AutoMovieEngineVector3.distance(current, requireMotionValue(material(time)).position) <= tolerance,
              `${part} misses its published material point at ${time} s`,
            );
          }
          const prior = stations[index - 1];
          if (prior === undefined) continue;
          for (const other of [...hands, ...hooks].filter((effector) => effector !== part))
            check(continuing.some((window) => window.part === other && window.start <= prior.end && station.start <= window.end),
              `${other} lets go during ${part}'s advance`);
        }
        const last = read(part, resumed.offset + duration - offset);
        if (part === "leftHand" || part === "rightHand") ahead.push(last.x);
        check(
          AutoMovieEngineVector3.distance(last, read(part, after.offset + 1 / 30 - offset)) <= tolerance,
          `${part} slips as the holding successor begins`,
        );
      }
      check(
        Math.abs(Math.max(...ahead) - (params.along + remaining.along)) <= tolerance,
        `the leading hand lands at ${Math.max(...ahead)} m`,
      );
    }

    function check(result: boolean, description: string): void {
      if (!result) failures.push(description);
    }
  });
});

describe("exercise apparatus swing plan", () => {
  /**
   * Pin the fixed apparatus swing to its entered grip and action clock.
   *
   * Scenarios:
   *
   * 1. An entered horizontal grip carries a swing with ordered bottom cues,
   *    a retained hanging base and a cut that keeps the grip.
   * 2. The displayed hand remains at the staged site. Out-of-order samples
   *    replay, and a different seed and tempo keep the timed cues.
   * 3. A zero window, zero amplitude, standing entry and absent support refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the support, clock, replay and adjacent refusal scenarios.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares and samples the public apparatus template on a fixed in-memory grip.
   * @evidence contracts/development/testing.md#independent-expectations The authored clock and fixture site give the timing and contact expectations.
   */
  test("Pin the fixed apparatus swing to its entered grip and action clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const display = motionActionContext.prepareDisplay(body);
    // Locate the bar in the closed hand independently of the motion reader.
    const palm: IAutoMovieMotionHumanBody["surfaces"]["sockets"]["gripLeft"] =
      body.surfaces.sockets.gripLeft;
    const point = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      palm,
    );
    const raised: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: { x: 0, y: 2, z: 0 },
      joints: { ...standing.entry.posture.joints, leftUpperArm: [155, 0, 0] },
      limbs: {},
    };
    const bones: IAutoMovieResolvedBones = display(raised).bones;
    const palmSlot: number = AutoMovieEngineBoneIndex[palm.bone];
    const mark: IAutoMovieVector3 = point(bones[palmSlot]!);
    const center: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareAutoMovieMassModel(body.massModel).pose(
        bones,
      ).centre;
    const opening: number =
      Math.atan2(mark.z - center.z, mark.y - center.y) / AutoMovieEngineQuaternion.DEG2RAD;
    const amplitude: number = 20;
    const pitch: number = amplitude - opening;
    const orient = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    });
    const root: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      mark,
      AutoMovieEngineQuaternion.rotateVector(
        orient(pitch),
        AutoMovieEngineVector3.subtract(raised.root, mark),
      ),
    );
    const params: AutoMovieMotionHumanApparatus.ISwing = {
      amplitude,
      seconds: 3,
      grips: [
        { side: "left", target: { type: "site", entity: "bar", site: "grip" } },
      ],
    };
    const options: motionActionContext.IOptions = {
      posture: { ...raised, root, pitch },
      base: { kind: "hanging" },
      props: [
        {
          subject: "bar",
          frame: { position: mark, rotation: { x: 0, y: 0, z: 0, w: 1 } },
          points: {
            grip: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
          },
          fixed: true,
        },
      ],
      supports: [
        {
          part: "leftHand",
          kind: "grip",
          support: { kind: "prop", subject: "bar", point: "grip" },
        },
      ],
    };
    let secondsReads: number = 0;
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.ISwing> =
      motionActionContext(
        body,
        {
          ...params,
          get seconds(): number {
            ++secondsReads;
            return params.seconds;
          },
        },
        options,
      );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanApparatus.swing(
      context,
    ));
    const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanApparatus.swing(
      motionActionContext(body, params, {
        ...options,
        seed: "another",
        offset: 5,
        tempo: 2,
      }),
    ));
    const bottom: number = plan.events.find(({ name }) => name === "bottom1")?.time ?? -1;
    const second: number = plan.events.find(({ name }) => name === "bottom2")?.time ?? -1;
    assert.ok(nclose(plan.end, 3) && nclose(replay.end, 3) &&
        0 < bottom && bottom < second && second < plan.end &&
        !plan.events.some(({ name }) => name === "release") &&
        plan.events.length === replay.events.length &&
        plan.events.every(({ name, time }, index) =>
          name === replay.events[index]!.name && nclose(time, replay.events[index]!.time),
        ), "the fixed clock includes two ordered bottom crossings and no release");
    assert.deepStrictEqual(plan.ends?.kind, "hanging", "the terminal base remains hanging");
    assert.deepStrictEqual(plan.interrupts.any?.[0]?.keep, ["grip"], "the terminal cut keeps the grip");
    assert.ok(plan.contacts.some(({ kind, part, support, start, end }) =>
        kind === "grip" && part === "leftHand" && support.kind === "prop" &&
          support.subject === "bar" && support.point === "grip" &&
          nclose(start, 0) && nclose(end, 1),
      ), "the left grip carries the complete window");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const first: IAutoMovieMotionHumanPosture = read(
      bottom,
      [],
      undefined,
      entry,
    );
    const later: IAutoMovieMotionHumanPosture = read(
      (bottom + second) / 2,
      [],
      undefined,
      entry,
    );
    const repeated: IAutoMovieMotionHumanPosture = read(
      bottom,
      [],
      undefined,
      entry,
    );
    const held = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      point(display(posture).bones[palmSlot]!);
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok([first, later, repeated].every((pose) =>
        AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(held(pose), mark)) <= tolerance,
      ), "the displayed palm stays at the fixture at and between crossings");
    const hip = (pose: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      display(pose).bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    assert.ok(!vclose(hip(first), hip(later), tolerance) && vclose(hip(first), hip(repeated)), "the displayed swing moves the hips and replays at a crossing");
    assert.deepStrictEqual(secondsReads, 1, "the live read does not prepare the clock again");

    for (const [trial, kind, axis] of [
      [
        motionActionContext(body, { ...params, seconds: 0 }, options),
        "parameter",
        "phases",
      ],
      [
        motionActionContext(body, { ...params, amplitude: 0 }, options),
        "parameter",
        "amplitude",
      ],
      [motionActionContext(body, params), "base", "base"],
      [
        motionActionContext(body, params, { ...options, supports: [] }),
        "reach",
        "holds",
      ],
    ] as const) {
      const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanApparatus.swing(trial));
      assert.deepStrictEqual([refusal.kind, refusal.axis], [kind, axis], `${axis} refusal`);
    }
  });
});

describe("exercise rope traverse template plan", () => {
  /**
   * Keep the final grip through the authored hang after a traverse.
   *
   * Scenarios:
   * 1. A fixed transfer closes the entered grip as the other opens.
   * 2. The new grip continues through the settling cut.
   * 3. An empty transfer window refuses before preparing the course.
   */
  test("Keep the final grip through the authored hang after a traverse", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: { x: 0, y: 1, z: 0 },
      joints: {
        ...standing.entry.posture.joints,
        rightUpperArm: [118, 18, 0],
        leftUpperArm: [108, 0, 0],
        rightLowerArm: [94, 0, 0],
        leftLowerArm: [75, 0, 0],
      },
      limbs: {},
    };
    const bones = motionActionContext.prepareDisplay(body)(posture).bones;
    const first: IAutoMovieVector3 = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" })(
      bones,
    ).position;
    const rail: IAutoMovieMotionHumanProp = {
      subject: "bar",
      fixed: true,
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {
        first: { point: first, normal: { x: 0, y: 1, z: 0 } },
        second: {
          point: { ...first, x: first.x + 0.22 },
          normal: { x: 0, y: 1, z: 0 },
        },
      },
    };
    const params: AutoMovieMotionHumanApparatus.IRopeTraverse = {
      holds: [
        { type: "site", entity: rail.subject, site: "first" },
        { type: "site", entity: rail.subject, site: "second" },
      ],
      seconds: 1.5,
      hold: 0.2,
    };
    const context = motionActionContext(body, params, {
      posture,
      base: { kind: "hanging" },
      props: [rail],
      supports: [
        {
          part: "rightHand",
          kind: "grip",
          support: {
            kind: "prop",
            subject: rail.subject,
            point: "first",
            carries: false,
          },
        },
      ],
    });
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanApparatus.ropeTraverse(context));
    assert.equal(plan.ends?.kind, "hanging");
    assert.equal(plan.decisive, "settle");
    assert.ok(nclose(plan.end, 1.7));
    for (const event of ["release1", "grasp2", "settle"])
      assertDeepClose(plan.events.find(({ name }) => name === event)?.time, 1.5);

    const [release, grasp] = plan.contacts;
    assert.equal(plan.contacts.length, 2);
    assert.ok(
      release?.part === "rightHand" && release.kind === "grip" && release.start === 0,
    );
    assert.ok(
      grasp?.part === "leftHand" && grasp.kind === "grip" && grasp.end === 1,
    );
    assert.equal(grasp.support.kind, "prop");
    assert.equal(grasp.support.point, "second");
    assert.ok(nclose(release.end * plan.end, 1.5));
    assert.ok(nclose(grasp.start * plan.end, 1.5));
    assert.equal(plan.interrupts.ropeTraverse?.[0]?.window.start, "settle");
    assert.deepEqual(plan.interrupts.ropeTraverse?.[0]?.keep, ["grip"]);

    const refusal: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanApparatus.ropeTraverse({
        ...context,
        params: { ...params, seconds: 0 },
      }),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "end");
  });
});
