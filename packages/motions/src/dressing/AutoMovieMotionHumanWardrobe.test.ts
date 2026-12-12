import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeStageJacket } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDress,
  IAutoMovieMotionHumanFasten,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanDressing,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanVariation,
  AutoMovieMotionHumanWardrobe,
} from "../index";
import { ORIGIN } from "../internal/reference-frames/ORIGIN";
import { prepareReadPreparedScalar } from "../internal/prepared-track-sampling/prepareReadPreparedScalar";
import { wardrobeAffordanceFrame } from "../internal/apparel/hands/wardrobeAffordanceFrame";
import { wardrobeCollar } from "../internal/wardrobe/wardrobeCollar";
import {
  footwearEntryFixture,
} from "../internal/test/motions/authoring/footwearEntryFixture";
import {
  wardrobeTemplatePlanFixtures,
} from "../internal/test/motions/authoring/wardrobeTemplatePlanFixtures";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { wardrobeFastenFixture } from "../internal/test/motions/authoring/wardrobeFastenFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  syntheticHumanPlan,
} from "../internal/test/motions/synthetic/syntheticHumanPlan";

/**
 * Buttoning and zipping place the pinch, drive and release on one clock.
 *
 * Scenarios:
 *
 * 1. The default closes a button and `open` takes it back through the hole.
 * 2. A zip opens to its upper stop and closes to its lower stop. An explicit
 *    travel ends partway along the same slider.
 * 3. Each plan keeps the declared pinch for the 0.45 s stroke and releases
 *    at the decisive event, with the specified travel still held at the end.
 */
describe("dressing fasten plan", () => {
  const { DURATION, FIXTURE, fixture, parameters, readyHand, rows } = wardrobeFastenFixture;

  function eventTime(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    return motion.events.find(
      (event: IAutoMovieMotionEvent) => event.name === name,
    )!.time;
  }

  test("Buttoning and zipping place the pinch, drive and release on one clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { subject: "actor" });
    const setup: IAutoMovieMotionHumanPrepared = readyHand(entry);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, setup);
    const posture: IAutoMovieMotionHumanPosture = read(setup.end, [], undefined, entry.entry.posture);
    const approach: IAutoMoviePose = AutoMovieMotionHumanPosture.prepareDisplay(body)(posture);
    for (const row of rows) {
      const params: IAutoMovieMotionHumanFasten = parameters(row);
      const context = motionActionContext(body, params, {
        subject: "actor", posture, pose: approach, offset: setup.end,
        props: [fixture(body, approach, row)],
      });
      const initial = { slider: row.from };
      const hardware: IAutoMovieMotionHumanPropReader = {
        ...context.prop(FIXTURE),
        state: () => initial,
      };
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDressing.fasten({
        ...context,
        prop: (subject: string): IAutoMovieMotionHumanPropReader =>
          subject === FIXTURE ? hardware : context.prop(subject),
      }));
      const label: string = `${row.name} ${row.direction ?? "close"} to ${row.to}`;
      const stroke: number = eventTime(motion, "stroke");
      const release: number = eventTime(motion, "relax");
      assert.deepEqual(motion.decisive, "fastened", `${label} decisive event`);
      assert.ok(stroke > 0 &&
          release < motion.end &&
          nclose(eventTime(motion, "pinched"), stroke) &&
          nclose(release - stroke, DURATION) &&
          nclose(eventTime(motion, "fastened"), release), `${label} phases and events on the stroke clock`);
      const grip: readonly IAutoMovieMotionHumanPreparedContact[] =
        motion.contacts.filter((contact) => contact.kind === "grip");
      assert.deepEqual(grip.map((c) => c.region), ["thumbPadRight", "indexPadRight"], `${label} working pads`);
      assert.ok(grip.every((contact) =>
          contact.part === "rightHand" &&
          contact.support.kind === "prop" &&
          contact.support.subject === FIXTURE &&
          contact.support.carries === false &&
          nclose(contact.start * motion.end, stroke) &&
          nclose(contact.end * motion.end, release),
        ), `${label} grip window on the fixture`);
      assert.deepEqual(motion.drives.map(({ prop, articulation }) => [prop, articulation]),
        [[FIXTURE, "slider"]], `${label} drives the authored slider`);
      const drive: (t: number) => number = prepareReadPreparedScalar(motion.drives[0]!.travel);
      assert.ok(nclose(drive(stroke), row.from) &&
          nclose(drive(release), row.to) &&
          nclose(drive(motion.end), row.to), `${label} slider endpoints and retained travel`);
    }
  });
});

/**
 * Pin the headwear rows' phase cues and transfer from grip to wear.
 *
 * Scenarios:
 *
 * 1. A right-hand hat goes onto the crown and a left-hand pair of glasses
 *    goes onto the nose bridge.
 * 2. A held prop becomes worn at the decisive cue, before the standing and
 *    walking cut opens.
 * 3. The same seed replays the cue times. A prop without entry custody is
 *    refused beside the admitted held prop.
 *
 */
describe("dressing wardrobe template plan dress", () => {
  const { CLOCK_ERROR, ONE, ZERO, eventTime } = wardrobeTemplatePlanFixtures;

  /** Staged side and body region for each headwear row. */
  interface IDressRow {
    item: IAutoMovieMotionHumanDress.Item;
    hand: AutoMovieHumanSide;
    region: AutoMovieHumanoidRegion;
  }

  /** Put the wear socket ahead of the carrying wrist at entry. */
  function headwear(
    body: IAutoMovieMotionHumanBody,
    item: IAutoMovieMotionHumanDress.Item,
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanProp {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const link: AutoMovieHumanoidBone = `${side}Hand`;
    const hand: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
      context,
      { target: { type: "link", link } },
    )(0));
    const hat: boolean = item === "hat";
    const wear: IAutoMovieAffordance = {
      id: "wear",
      kind: "socket",
      frame: {
        translation: hat ? { x: 0, y: 0.1, z: 0 } : ZERO,
        rotation: hat
          ? { x: 1, y: 0, z: 0, w: 0 }
          : { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
        scale: ONE,
      },
      extent: null,
    };
    return {
      subject: item,
      frame: {
        position: {
          x: hand.position.x + (side === "right" ? 0.12 : -0.02),
          y: hand.position.y + 0.14,
          z: hand.position.z + 0.1,
        },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: [wear],
      shapes: hat
        ? [
            {
              id: "brim",
              material: "felt",
              kind: "box",
              transform: {
                position: ZERO,
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
              halfExtents: { x: 0.14, y: 0.002, z: 0.14 },
            },
          ]
        : [],
    };
  }

  test("Pin the headwear rows' phase cues and transfer from grip to wear", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rows: readonly IDressRow[] = [
      { item: "hat", hand: "right", region: "crown" },
      { item: "glasses", hand: "left", region: "noseBridge" },
    ];
    for (const { item, hand, region } of rows) {
      const prop: IAutoMovieMotionHumanProp = headwear(body, item, hand);
      const params: IAutoMovieMotionHumanDress.IParams = {
        item,
        prop: prop.subject,
      };
      const options: motionActionContext.IOptions = {
        props: [prop],
        holds: { [hand]: prop.subject },
        seed: "headwear",
      };
      const prepare: typeof AutoMovieMotionHumanWardrobe.dressHat =
        item === "hat"
          ? AutoMovieMotionHumanWardrobe.dressHat
          : AutoMovieMotionHumanWardrobe.dressGlasses;
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(
        motionActionContext(body, { prop: params.prop }, options),
      ));
      const ready: number = eventTime(motion, "ready");
      const stroke: number = eventTime(motion, "stroke");
      const relax: number = eventTime(motion, "relax");
      assert.equal(motion.family, "dress");
      assert.equal(motion.decisive, "stroke");
      assert.ok(ready > 0);
      assert.ok(nclose(eventTime(motion, "strokeStart"), ready, CLOCK_ERROR));
      assert.ok(nclose(stroke - ready, 0.4, CLOCK_ERROR));
      assert.ok(nclose(relax - stroke, 0.15, CLOCK_ERROR));
      assert.ok(relax < motion.end);
      for (const family of ["stand", "walk"] as const)
        assert.deepEqual(motion.interrupts[family]?.[0]?.window, {
          start: "relax",
          end: 1,
        });
      const grip: IAutoMovieMotionHumanPreparedContact | undefined =
        motion.contacts.find(
          (contact) =>
            contact.kind === "grip" &&
            contact.part === `${hand}Hand` &&
            contact.support.kind === "prop" &&
            contact.support.subject === prop.subject,
        );
      assert.ok(grip);
      assert.ok(nclose(grip.start, 0, CLOCK_ERROR));
      assert.ok(nclose(grip.end * motion.end, stroke, CLOCK_ERROR));
      assert.equal(motion.wears.length, 1);
      const [wear] = motion.wears;
      assert.ok(wear);
      assert.equal(wear.prop, prop.subject);
      assert.equal(wear.bone, body.surfaces.regions[region]?.bone);
      assert.ok(nclose(wear.start * motion.end, stroke, CLOCK_ERROR));

      const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWardrobe.dress(
        motionActionContext(body, params, options),
      ));
      assert.deepEqual(
        replay.events.map(({ name }) => name),
        motion.events.map(({ name }) => name),
      );
      for (const [index, event] of replay.events.entries())
        assert.ok(nclose(event.time, motion.events[index]!.time, CLOCK_ERROR));
      assert.equal(
        readMotionFinding(
          AutoMovieMotionHumanWardrobe.dress(
            motionActionContext(body, params, { ...options, holds: {} }),
          ),
        )?.kind,
        "affordance",
      );
      if (item === "hat") {
        const socket: IAutoMovieAffordance = prop.affordances![0]!;
        const sidewalls: IAutoMovieMotionHumanProp = {
          ...prop,
          affordances: [
            socket,
            { ...socket, id: "hold", kind: "handle" },
            { ...socket, id: "brace", kind: "handle" },
          ],
        };
        const helmet = readMotionFinding(
            AutoMovieMotionHumanWardrobe.dress(
              motionActionContext(body, params, {
                ...options,
                props: [sidewalls],
              }),
            ),
        );
        assert.equal(helmet?.kind, "affordance");
        assert.equal(helmet?.axis, "prop");
      }
    }
  });
});

describe("wardrobe gesture admission", () => {
  test("reports occupied brim hands and a ring cast onto its own dresser", async () => {
    const body = await humanFixtureBody("m-average");
    const hat = AutoMovieMotionHumanWardrobe.tipHat(motionActionContext(
      body,
      { prop: "hat", hand: "right" },
      { subject: "dresser", holds: { right: "bag" } },
    ));
    assert.equal(hat.value, null);
    assert.equal(readMotionFinding(hat).axis, "hand");
    const ring = AutoMovieMotionHumanWardrobe.slipRing(motionActionContext(
      body,
      { prop: "ring", partner: "dresser" },
      { subject: "dresser" },
    ));
    assert.equal(ring.value, null);
    assert.equal(readMotionFinding(ring).axis, "partner");
  });
});

/**
 * Transfer a rigid helmet from its two side grips at the authored release.
 *
 * Scenarios:
 * 1. Lift, seat and release keep their cues, and wear starts at release.
 * 2. Zero time for the descent refuses beside the admitted course.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The rigid shell starts held by both side grips and becomes worn at release.
 * @evidence contracts/development/testing.md#behavioral-verification Call the public helmet template with the displayed two-handed entry and inspect the plan.
 * @evidence contracts/development/testing.md#independent-expectations The authored phase lengths fix each cue, and the wear begins when both hands release.
 */
describe("dressing wardrobe template plan helmet", () => {
  const { CLOCK_ERROR, ZERO, eventTime, stagedWardrobeHelmet } = wardrobeTemplatePlanFixtures;

  test("Transfer a rigid helmet from its two side grips at the authored release", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const neutral: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
      neutral, { target: { type: "site", site: "crown" } },
    )(0));
    const helmet: IAutoMovieMotionHumanProp = stagedWardrobeHelmet(crown);
    const entry: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {}, { props: [helmet] });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [{ name: "ready", length: 1, fixed: true, event: false }],
    }));
    const grip: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entry, {
        phases,
        base: AutoMovieMotionHumanBase.entered(entry, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanCustody.share(entry, {
            phases,
            prop: helmet.subject,
            frame: { type: "world", transform: helmet.frame },
            holders: [
              { side: "left", site: "brace", start: "start" },
              { side: "right", site: "hold", start: "start" },
            ],
            path: [
              {
                time: "start",
                pose: {
                  position: ZERO,
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
            ],
          })),
        ],
      }));
    const posture: IAutoMovieMotionHumanPosture =
      AutoMovieMotionHumanEvaluator.prepareRead(body, grip)(
        0,
        grip.inputs.map(() => ({
          transform: helmet.frame,
          velocity: ZERO,
          angularVelocity: ZERO,
          acceleration: ZERO,
        })),
        undefined,
        entry.entry.posture,
      );
    const params: AutoMovieMotionHumanWardrobe.IHelmet = {
      prop: helmet.subject,
      lift: 2,
      lower: 1,
      seat: 0.5,
      recover: 0.5,
    };
    const context = motionActionContext(body, params, {
      posture,
      props: [helmet],
      holds: { left: helmet.subject, right: helmet.subject },
    });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWardrobe.dressHelmet(context));
    assert.equal(motion.decisive, "release");
    for (const [event, time] of [["lifted", 2], ["placed", 3], ["release", 3.5], ["relax", 4]] as const)
      assert.ok(nclose(eventTime(motion, event), time, CLOCK_ERROR), event);
    const wear = motion.wears.find(({ prop }) => prop === helmet.subject);
    assert.equal(wear?.bone, "head");
    assert.ok(wear && nclose(wear.start * motion.end, 3.5, CLOCK_ERROR));
    assert.equal(motion.contacts.filter(({ kind }) => kind === "grip").length, 2);
    assert.equal(motion.holds.length, 0);
    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanWardrobe.dressHelmet({
          ...context, params: { ...params, lower: 0 },
        }),
      ).path,
      "times",
    );
  });
});

/**
 * Preserve the authored neck loop cues and transfer wear to its recipient.
 *
 * Scenarios:
 * 1. A two-handed loop lifts, seats and transfers on the authored clock.
 * 2. Zero time to descend refuses before the course is prepared.
 */
describe("dressing wardrobe template plan neck loop", () => {
  const { ZERO, eventTime, stagedWardrobeNeckLoop } = wardrobeTemplatePlanFixtures;

  test("Preserve the authored neck loop cues and transfer wear to its recipient", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const recipient: IAutoMovieMotionHumanBody = await humanFixtureBody(
      "f-small",
    );
    const partner: IAutoMovieMotionHumanActionContext = motionActionContext(
      recipient,
      {},
      { at: { x: 0, y: -0.1, z: 0.4 } },
    );
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
      partner,
      { target: { type: "site", site: "crown" } },
    )(0));
    const prop: IAutoMovieMotionHumanProp = stagedWardrobeNeckLoop(crown);
    const params: AutoMovieMotionHumanWardrobe.IPlaceOverHead = {
      prop: prop.subject,
      partner: "recipient",
      lift: 1,
      lower: 1,
      seat: 0.25,
      recover: 0.5,
    };
    const staged: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      params,
      { props: [prop] },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "close" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(staged, {
        phases: [{ name: "close", length: 1, fixed: true, event: false }],
      }));
    const grip: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      staged,
      {
        phases,
        base: preparedMotion.part(),
        parts: [
          requireMotionValue(AutoMovieMotionHumanCustody.share(staged, {
            phases,
            prop: prop.subject,
            frame: { type: "world", transform: ORIGIN },
            holders: [
              { side: "left", site: "holdLeft", start: "start" },
              { side: "right", site: "holdRight", start: "start" },
            ],
            path: [{ time: "start", pose: prop.frame }],
          })),
        ],
      },
    ));
    const posture: IAutoMovieMotionHumanPosture =
      AutoMovieMotionHumanEvaluator.prepareRead(body, grip)(
        0,
        grip.inputs.map(() => ({
          transform: prop.frame,
          velocity: ZERO,
          angularVelocity: ZERO,
          acceleration: ZERO,
        })),
        undefined,
        staged.entry.posture,
      );
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IPlaceOverHead> =
      motionActionContext(body, params, {
        posture,
        props: [prop],
        holds: { left: prop.subject, right: prop.subject },
        partners: [
          {
            subject: params.partner,
            body: recipient,
            plan: syntheticHumanPlan({
              duration: 3,
              posture: partner.entry.posture,
            }),
          },
        ],
      });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWardrobe.placeOverHead(context));
    assert.equal(motion.family, "dress");
    assert.equal(motion.decisive, "release");
    assert.equal(motion.end, 2.75);
    for (const [event, time] of [
      ["lifted", 1], ["placed", 2], ["release", 2.25], ["relax", 2.75],
    ] as const) assert.equal(eventTime(motion, event), time);
    const wear = motion.wears.find(
      ({ prop: subject }) => subject === prop.subject,
    );
    assert.equal(wear?.wearer, params.partner);
    assert.equal(wear?.start, 2.25 / 2.75);
    assert.equal(motion.holds.length, 0);
    assert.equal(
      readMotionFinding(
        AutoMovieMotionHumanWardrobe.placeOverHead({
          ...context,
          params: { ...params, lower: 0 },
        }),
      ).path,
      "times",
    );
  });
});

/**
 * Pin jacket seating, sleeve and seated footwear rows to their phase cues.
 *
 * Scenarios:
 * 1. A held jacket transfers to the chest before the holding hand recovers.
 * 2. Sleeve insertion and withdrawal share the aperture, with the same
 *    crossing and clearance times and no change of dress custody.
 * 3. Seated donning transfers custody at the clearance cue. The seat and
 *    opposite foot remain supported. Standing refuses both footwear rows.
 *
 * The footwear cases share the seated entry of `footwearEntryFixture`, which
 * the Reach footwear case also stages.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Cover both sleeve directions, a timed seated shoe exchange and its standing refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Call the wardrobe thread template against staged, in-memory props and seated or standing entries.
 * @evidence contracts/development/testing.md#independent-expectations The phase lengths place the crossing and custody cues, and the seat and opposite plant span the shoe exchange.
 */
describe("dressing wardrobe template plan thread", () => {
  const { CLOCK_ERROR, eventTime } = wardrobeTemplatePlanFixtures;

  /** The seated entry holding the shoe, staged once for both footwear cases. */
  let seatedEntry: Promise<{
    body: IAutoMovieMotionHumanBody;
    entry: IAutoMovieMotionHumanActionContext;
    shoe: IAutoMovieMotionHumanProp;
  }> | undefined;
  function stageSeated() {
    return (seatedEntry ??= humanFixtureBody("m-average").then((body) => ({
      body,
      ...footwearEntryFixture(body),
    })));
  }

  test("Jacket seating transfers custody at the collar before the holding hand recovers", async () => {
    const body = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanWardrobe.IJacketOn = { prop: "jacket", hand: "left" };
    const entered = motionActionContext(body, params);
    const collar: IAutoMovieRigidTransform = requireMotionValue(wardrobeCollar(entered));
    const stock = AutoMovieMotionHumanObject.prop(
      params.prop,
      requireArchetypeFixture(AutoMovieArchetypeStageJacket.create({
        id: params.prop, width: 0.39, depth: 0.3, length: 0.48,
        sleeveWidth: 0.19, sleeveLength: 0.04, zipTravel: 0.15,
      })),
      { at: ORIGIN.position, yaw: 0 },
    );
    const socket = stock.affordances!.find(({ id }) => id === "wear")!;
    const jacket: IAutoMovieMotionHumanProp = {
      ...stock,
      frame: AutoMovieEngineRigidTransform.prepareParent(wardrobeAffordanceFrame(socket))({
        ...collar,
        position: { ...collar.position, z: collar.position.z + 0.04 },
      }),
    };
    const seated = motionActionContext(body, params, {
      props: [jacket], holds: { left: jacket.subject },
    });
    const seat = requireMotionValue(AutoMovieMotionHumanWardrobe.prepareJacketSeat(seated, params));
    const plan = requireMotionValue(AutoMovieMotionHumanWardrobe.jacketOn(seated));
    const worn = eventTime(plan, "jacketWorn");
    const relax = eventTime(plan, "relax");
    assert.ok(nclose(seat.reach, 0.04, CLOCK_ERROR));
    assert.ok(0 < worn && worn < relax);
    assert.ok(nclose(worn, relax - worn, CLOCK_ERROR));
    assert.equal(plan.decisive, "jacketWorn");
    assert.ok(nclose(relax, plan.end, CLOCK_ERROR));
    assert.deepEqual(plan.wears, [{ prop: jacket.subject, bone: "chest", start: worn / plan.end }]);
    const grip = plan.contacts.find(({ part, kind }) => part === "leftHand" && kind === "grip");
    assert.ok(grip);
    assert.ok(nclose(grip.end, worn / plan.end, CLOCK_ERROR));

    const unheld = motionActionContext(body, params, { props: [jacket] });
    const incomplete = motionActionContext(body, params, {
      holds: { left: jacket.subject },
      props: [{
        ...jacket,
        affordances: jacket.affordances!.filter(({ id }) => id !== "rightSleeveOpening"),
      }],
    });
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanWardrobe.jacketOn(unheld),
    )?.axis, "prop");
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanWardrobe.jacketOn(incomplete),
    )?.axis, "opening");
  });

  test("Sleeve insertion and withdrawal share the aperture's cues and keep dress custody", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const posed: IAutoMovieResolvedBones =
      body.poseResolution.resolveMap(standing.entry.pose);
    const shoulder: IAutoMovieVector3 =
      posed[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
    const other: IAutoMovieVector3 =
      posed[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const jacket: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "jacket",
      requireArchetypeFixture(AutoMovieArchetypeStageJacket.create({
        id: "jacket",
        width: 0.39,
        depth: 0.3,
        length: 0.48,
        sleeveWidth: 0.19,
        sleeveLength: 0.04,
        zipTravel: 0.15,
      })),
      {
        at: {
          x: (shoulder.x + other.x) / 2,
          y: (shoulder.y + other.y) / 2 - 0.085,
          z: (shoulder.z + other.z) / 2 + 0.1,
        },
        yaw: 0,
      },
    );
    for (const kind of ["sleeveIn", "sleeveOut"] as const) {
      const params: AutoMovieMotionHumanWardrobe.IThread = {
        kind,
        prop: jacket.subject,
        side: "left",
        approach: 1,
        passage: 0.125,
        recover: 0.5,
      };
      const context = motionActionContext(body, params, { props: [jacket] });
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWardrobe.thread(
        context,
      ));
      assert.equal(motion.decisive, "sleeveClear");
      assert.ok(nclose(eventTime(motion, "sleeveOpening"), 1, CLOCK_ERROR));
      assert.ok(nclose(eventTime(motion, "sleeveClear"), 1.125, CLOCK_ERROR));
      assert.ok(nclose(eventTime(motion, "relax"), 1.625, CLOCK_ERROR));
      assert.equal(motion.interrupts.any?.[0]?.window.start, "relax");
      assert.equal(motion.wears.length, 0);
      assert.equal(motion.holds.length, 0);
      assert.equal(
        readMotionFinding(
          AutoMovieMotionHumanWardrobe.thread({
            ...context, params: { ...params, passage: 0 },
          }),
        ).path,
        "times",
      );
    }
    // Left out, the three lengths are the measured passage's own clock.
    const params: AutoMovieMotionHumanWardrobe.IThread = {
      kind: "sleeveIn",
      prop: jacket.subject,
      side: "left",
    };
    const context = motionActionContext(body, params, { props: [jacket] });
    const measured = requireMotionValue(AutoMovieMotionHumanReach.measureThread(context, {
      garment: jacket.subject,
      limb: "leftArm",
      opening: "leftSleeveOpening",
      direction: "on",
    }));
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanWardrobe.thread(context));
    assert.ok(nclose(eventTime(motion, "sleeveOpening"), measured.opening, CLOCK_ERROR));
    assert.ok(nclose(eventTime(motion, "sleeveClear"), measured.clear, CLOCK_ERROR));
    assert.ok(nclose(eventTime(motion, "relax"), measured.end, CLOCK_ERROR));
  });

  test("A standing entry refuses both footwear rows", async () => {
    const { body, shoe } = await stageSeated();
    for (const kind of ["footwearOn", "footwearOff"] as const) {
      const params: AutoMovieMotionHumanWardrobe.IThread = {
        kind,
        prop: shoe.subject,
        side: "right",
        approach: 1,
        passage: 1,
        recover: 1,
      };
      const context = motionActionContext(body, params, { props: [shoe] });
      assert.equal(
        readMotionFinding(AutoMovieMotionHumanWardrobe.thread(context)).kind,
        "base",
      );
    }
  });

  test("Seated donning transfers custody at the clearance cue and keeps the seat and opposite plant", async () => {
    const { entry, shoe } = await stageSeated();
    // Keep the admitted authored clock separate from the natural-clock fit.
    // The Reach footwear case measures the same geometry and verifies its path.
    const approach: number = 2.1552;
    const passage: number = 0.7056;
    const params: AutoMovieMotionHumanWardrobe.IThread = {
      kind: "footwearOn",
      prop: shoe.subject,
      side: "right",
      approach,
      passage,
      recover: 1.34,
    };
    const clear: number = approach + passage;
    const seated: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IThread> =
      { ...entry, params };
    const fitted: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWardrobe.thread(
      seated,
    ));
    assert.equal(fitted.decisive, "footwearWorn");
    assert.ok(
      nclose(eventTime(fitted, "footwearOpening"), approach, CLOCK_ERROR),
    );
    assert.ok(nclose(eventTime(fitted, "footwearWorn"), clear, CLOCK_ERROR));
    const wear = fitted.wears.find(({ prop }) => prop === shoe.subject);
    assert.equal(wear?.bone, "rightFoot");
    assert.ok(wear && nclose(wear.start * fitted.end, clear, CLOCK_ERROR));
    assert.ok(fitted.contacts.some(({ kind, start, end }) =>
      kind === "seat" && start === 0 && end === 1));
    assert.ok(fitted.contacts.some(({ part, kind, start, end }) =>
      part === "leftFoot" && kind === "plant" && start === 0 && end === 1));
  });
});

/**
 * Pin both zip directions from a partially closed slider.
 *
 * Scenarios:
 *
 * 1. A slider at 0.05 m opens to zero with the left hand and closes to its
 *    0.12 m stop with the right hand, using the same entry slider state.
 * 2. The drive begins at `zipHeld`, ends at `strokeEnd`, and the return
 *    ends at the `relax` cut.
 * 3. An occupied or supporting hand and an undeclared zip are refused
 *    alongside the admitted free-hand plan.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both slider directions, the cue windows and the entry refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public wardrobe template and reads its plan, drive keys and claims.
 * @evidence contracts/development/testing.md#independent-expectations Uses the declared stops and entry coordinate to set each expected displacement, and the shared transport primitive to verify the phase lengths.
 *
 */
describe("dressing wardrobe template plan zip", () => {
  const { CLOCK_ERROR, ONE, ZERO, eventTime } = wardrobeTemplatePlanFixtures;

  /** Staged side and independent stop for each zip direction. */
  interface IZipRow {
    kind: AutoMovieMotionHumanWardrobe.IZip["kind"];
    side: AutoMovieHumanSide;
    endpoint: number;
    distance: number;
  }

  /** Stage the same partially closed pull in front of either working hand. */
  function zipContext(
    body: IAutoMovieMotionHumanBody,
    kind: AutoMovieMotionHumanWardrobe.IZip["kind"],
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IZip> {
    const position: IAutoMovieVector3 = {
      x: side === "left" ? 0.3 : -0.3,
      y: 1.1,
      z: 0.35,
    };
    const slider: IAutoMovieAffordance = {
      id: "zip",
      kind: "slider",
      extent: null,
      parts: ["pull"],
      travel: 0.12,
      frame: {
        translation: position,
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: ONE,
      },
    };
    const pull: IAutoMoviePhysicalShape = {
      id: "pull",
      kind: "box",
      material: "steel",
      transform: { position, rotation: slider.frame.rotation },
      halfExtents: { x: 0.008, y: 0.012, z: 0.002 },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "jacket",
      frame: { position: ZERO, rotation: slider.frame.rotation },
      points: {
        zip: {
          point: { ...position, y: position.y + 0.05 },
          normal: { x: 0, y: 1, z: 0 },
        },
      },
      affordances: [slider],
      shapes: [pull],
      articulate: ({ zip = 0 }): IAutoMovieMotionHumanProp.IPosed => {
        const translation: IAutoMovieVector3 = {
          ...position,
          y: position.y + zip,
        };
        return {
          affordances: [{ ...slider, frame: { ...slider.frame, translation } }],
          shapes: [
            { ...pull, transform: { ...pull.transform, position: translation } },
          ],
        };
      },
    };
    const neutral: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IZip> =
      motionActionContext(
        body,
        { kind, prop: prop.subject, side },
        { props: [prop] },
      );
    const reader: IAutoMovieMotionHumanPropReader = {
      ...neutral.prop(prop.subject),
      state: () => ({ zip: 0.05 }),
    };
    return {
      ...neutral,
      prop: (subject: string): IAutoMovieMotionHumanPropReader =>
        subject === prop.subject ? reader : neutral.prop(subject),
    };
  }

  /** Evaluate the sole interval at an authored boundary. */
  function curveValue(
    curve: IAutoMovieMotionHumanPreparedCurve,
    elapsed: number,
  ): number {
    return curve.coefficients.reduce(
      (sum, coefficient, power) => sum + coefficient * elapsed ** power,
      0,
    );
  }

  test("Pin both zip directions from a partially closed slider", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rows: readonly IZipRow[] = [
      { kind: "openZip", side: "left", endpoint: 0, distance: 0.05 },
      { kind: "closeZip", side: "right", endpoint: 0.12, distance: 0.07 },
    ];
    for (const { kind, side, endpoint, distance } of rows) {
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IZip> =
        zipContext(body, kind, side);
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanWardrobe.wardrobe(context));
      assert.equal(motion.family, "wardrobe");
      assert.equal(motion.decisive, "strokeEnd");
      const grip: number = eventTime(motion, "zipHeld");
      const release: number = eventTime(motion, "strokeEnd");
      assert.ok(grip > 0 && grip < release && release < motion.end);
      const stroke: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(context, {
        distance,
        target: 0,
      })).duration;
      assert.ok(nclose(release - grip, stroke, CLOCK_ERROR));
      assert.ok(nclose(eventTime(motion, "drive"), grip, CLOCK_ERROR));
      assert.ok(nclose(eventTime(motion, "driven"), release, CLOCK_ERROR));
      assert.ok(nclose(eventTime(motion, "relax"), motion.end, CLOCK_ERROR));
      assert.deepEqual(motion.interrupts.any?.[0]?.window, {
        start: "relax",
        end: 1,
      });
      assert.equal(motion.drives.length, 1);
      const [drive] = motion.drives;
      assert.ok(drive);
      assert.equal(drive.prop, "jacket");
      assert.equal(drive.articulation, "zip");
      assert.ok(nclose(drive.travel.times[0]!, grip, CLOCK_ERROR));
      assert.ok(nclose(drive.travel.times[1]!, release, CLOCK_ERROR));
      assert.ok(nclose(curveValue(drive.travel, 0), 0.05, CLOCK_ERROR));
      assert.ok(
        nclose(curveValue(drive.travel, release - grip), endpoint, CLOCK_ERROR),
      );
      const claim: IAutoMovieMotionHumanPrepared["claims"][number] | undefined =
        motion.claims.find((candidate) => candidate.site === "zip");
      assert.ok(claim);
      assert.equal(claim.holder.effector, `${side}Hand`);
      assert.equal(claim.role, "grip");
      assert.ok(nclose(claim.start, grip, CLOCK_ERROR));
      assert.ok(nclose(claim.end, release, CLOCK_ERROR));
      const occupied = readMotionFinding(AutoMovieMotionHumanWardrobe.wardrobe({
        ...context,
        entry: { ...context.entry, holds: { [side]: "other" } },
      }));
      assert.equal(occupied.kind, "affordance");
      assert.equal(occupied.path, "side");
      const supporting = readMotionFinding(AutoMovieMotionHumanWardrobe.wardrobe({
            ...context,
            entry: {
              ...context.entry,
              supports: [
                ...context.entry.supports,
                {
                  part: `${side}Hand`,
                  kind: "bear",
                  support: { kind: "ground" },
                },
              ],
            },
      }));
      assert.equal(supporting.kind, "affordance");
      assert.equal(supporting.path, "side");
      const missing = readMotionFinding(AutoMovieMotionHumanWardrobe.wardrobe({
            ...context,
            prop: (subject: string): IAutoMovieMotionHumanPropReader => {
              const reader: IAutoMovieMotionHumanPropReader = context.prop(
                subject,
              );
              return { ...reader, prop: { ...reader.prop, affordances: [] } };
            },
      }));
      assert.equal(missing.kind, "affordance");
      assert.equal(missing.path, "opening");
    }
  });
});
