import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFace,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

describe("everyday hand to face", () => {
  /** One bare-hand row and its expected contact and action times in seconds. */
  interface IHandCase {
    contact: IFaceContactExpectation;
    hand?: AutoMovieHumanSide;
    shownRegion?: AutoMovieHumanoidRegion;
    hold?: number;
    seed?: string;
    dwell: number;
  }

  /**
   * Check the hand-to-face rows' cues, self-contact and outgoing cuts.
   *
   * Scenarios:
   * 1. The default right index finger touches the nose for one second.
   * 2. A left palm covers its cheek for the staging dwell.
   * 3. A wipe uses its staging dwell or the caller's dwell without moving
   *    its arrival cue.
   * 4. The default touch cue survives a seed change and its pose replays after
   *    the evaluator reads forward to release and then backward to entry.
   */
  async function checkSelfContact(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cases: readonly IHandCase[] = [
      {
        contact: { type: "touch", region: "nose" },
        seed: "touch-replay",
        dwell: 1,
      },
      {
        contact: { type: "cover", region: "cheekRight" },
        hand: "left",
        shownRegion: "cheekLeft",
        dwell: 1.2,
      },
      {
        contact: { type: "wipe", region: "mouth" },
        dwell: 0.6,
      },
      {
        contact: { type: "wipe", region: "mouth" },
        hold: 0.8,
        dwell: 0.8,
      },
    ];
    let touched:
      | {
          context: IAutoMovieMotionHumanActionContext<
            IAutoMovieMotionHumanHandToFace.IParams
          >;
          plan: IAutoMovieMotionHumanPrepared;
        }
      | undefined;
    for (const { contact, hand, shownRegion, hold, seed, dwell } of cases) {
      const context: IAutoMovieMotionHumanActionContext<
        IAutoMovieMotionHumanHandToFace.IParams
      > = motionActionContext(
        body,
        {
          kind: authored(contact, dwell),
          ...(hand === undefined ? {} : { hand }),
          ...(hold === undefined ? {} : { hold }),
        },
        seed === undefined ? undefined : { seed },
      );
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanFace.handToFace(context));
      if (contact.type === "touch") touched = { context, plan };
      const { ready, relax } = checkClock(contact.type, plan, "atFace", dwell);
      const windows: readonly IAutoMovieMotionHumanPreparedContact[] =
        plan.contacts.filter(
          (window: IAutoMovieMotionHumanPreparedContact): boolean =>
            window.part === "leftHand" || window.part === "rightHand",
        );
      assert.deepStrictEqual(windows.length, 1, `${contact.type} uses one hand`);
      const window: IAutoMovieMotionHumanPreparedContact = windows[0]!;
      assert.deepStrictEqual([window.part, window.support], [
          `${hand ?? "right"}Hand`,
          { kind: "person", subject: context.subject, region: shownRegion ?? contact.region },
        ], `${contact.type} at its anatomical site`);
      assert.ok(nclose(window.start * plan.end, ready) &&
          nclose(window.end * plan.end, relax), `${contact.type} advertises its whole contact window`);
      assert.deepStrictEqual(plan.holds.length, 0, `${contact.type} leaves its hands free`);
    }

    assert.ok(touched !== undefined, "the touch row prepares its plan");
    const { context, plan } = touched;
    checkClock(
      "alternate seed",
      requireMotionValue(AutoMovieMotionHumanFace.handToFace(
        motionActionContext(body, context.params, { seed: "touch-other" }),
      )),
      "atFace",
      1,
    );
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    function handAt(time: number): IAutoMovieResolvedBone {
      return display(read(time, [], undefined, context.entry.posture)).bones[
        AutoMovieEngineBoneIndex.rightHand
      ]!;
    }
    const ready: number = instant(plan, "ready");
    const arrived: IAutoMovieResolvedBone = handAt(ready);
    handAt(instant(plan, "relax"));
    handAt(0);
    const replayed: IAutoMovieResolvedBone = handAt(ready);
    assert.ok(vclose(replayed.worldPosition, arrived.worldPosition) &&
        qclose(replayed.worldRotation, arrived.worldRotation), "the same contact pose replays after a reverse-order sample");
  }

  /**
   * Check the clocks and unbroken custody of a cup and a phone.
   *
   * Scenarios:
   * 1. A vessel held for drinking uses the measured transport and drink times.
   * 2. A phone with a screen site uses the hand holding it and a three-second dwell.
   */
  async function checkHeldActs(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const palm: IAutoMovieVector3 = body.surfaces.sockets.palmRight.point;
    const grip: IAutoMovieVector3 = body.surfaces.sockets.gripRight.point;
    const rimHeight: number = 0.055;
    const radius: number = 0.035;
    const yaw: number = 20;
    const radians: number = (yaw * Math.PI) / 180;
    const cupGrip: IAutoMovieRigidTransform = {
      position: {
        x: grip.x + Math.sin(radians) * rimHeight,
        y: grip.y - 0.2 * body.measure.hand + radius,
        z: grip.z + 0.4 * body.measure.hand - Math.cos(radians) * rimHeight,
      },
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(-yaw),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90),
      ),
    };
    const cup: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanFace.handToFace(
        motionActionContext<IAutoMovieMotionHumanHandToFace.IParams>(
          body,
          { kind: "drink", prop: "cup" },
          {
            props: [
              heldProp(
                "cup",
                "lip",
                { x: 0, y: rimHeight, z: radius },
                IDENTITY.rotation,
              ),
            ],
            holds: { right: "cup" },
            carried: { right: cupGrip },
            uses: { right: { tip: "lip", at: "mouth", line: "square" } },
          },
        ),
      ));
    // Alt Murphy et al. (2006), Table 2: https://doi.org/10.1186/1743-0003-3-18.
    const drink: IClockWindow = checkClock("drink", cup, "atMouth", 1.71);
    assert.ok(drink.ready >= 1.15 - 1e-9, "the drink preserves the measured forward transport");
    assert.ok(cup.end - drink.relax >= 1.77 - 1e-9, "the drink preserves the measured return");
    checkCustody(cup, "cup");
    const phone: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanFace.handToFace(
        motionActionContext<IAutoMovieMotionHumanHandToFace.IParams>(
          body,
          { kind: "phone", prop: "phone" },
          {
            props: [
              heldProp(
                "phone",
                "screen",
                { x: palm.x, y: palm.y - 0.025, z: palm.z + 0.006 },
                AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
                  180,
                ),
              ),
            ],
            holds: { right: "phone" },
            carried: { right: IDENTITY },
          },
        ),
      ));
    checkClock("phone", phone, "atEar", 3);
    checkCustody(phone, "phone");
  }

  /**
   * Refuse unusable hands and contact intervals at the template's public entry.
   *
   * Scenarios:
   * 1. A hand holding a bag cannot cover the face.
   * 2. A phone must already be in the chosen hand.
   * 3. An authored hold cannot have a negative duration.
   */
  async function checkRefusals(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    function refuse(
      params: IAutoMovieMotionHumanHandToFace.IParams,
      options?: motionActionContext.IOptions,
    ): IAutoMovieMotionError {
      return readMotionFinding(AutoMovieMotionHumanFace.handToFace(
          motionActionContext(body, params, options),
        ));
    }
    const busy: IAutoMovieMotionError = refuse(
      { kind: authored({ type: "cover", region: "cheekRight" }, 1.2) },
      { holds: { right: "bag" } },
    );
    assert.deepStrictEqual([busy?.kind, busy?.axis, busy?.value], ["affordance", "hand", "bag"], "the occupied bare hand refuses");
    const wrongHand: IAutoMovieMotionError = refuse(
      { kind: "phone", prop: "phone", hand: "left" },
      { holds: { right: "phone" } },
    );
    assert.deepStrictEqual([wrongHand?.kind, wrongHand?.axis], ["affordance", "prop"], "the phone must be in the selected hand");
    const negative: IAutoMovieMotionError = refuse({ kind: "wipeMouth", hold: -0.01 });
    assert.deepStrictEqual([negative?.kind, negative?.axis], ["parameter", "hold"], "authored dwell is nonnegative");
    const stroke: IAutoMovieMotionError = refuse({ kind: "wipeMouth", strokeSeconds: -0.01 });
    assert.deepStrictEqual([stroke?.kind, stroke?.axis], ["parameter", "strokeSeconds"], "an authored stroke has nonnegative seconds");
    const zero = requireMotionValue(AutoMovieMotionHumanFace.handToFace(motionActionContext(body, { kind: "wipeMouth", hold: 0 })));
    assert.ok(instant(zero, "strokeEnd") > instant(zero, "strokeStart"));
  }

  const IDENTITY: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };

  /** Declare the one material site the acquired prop presents. */
  function heldProp(
    subject: string,
    site: string,
    translation: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieMotionHumanProp {
    return {
      subject,
      frame: IDENTITY,
      points: {},
      affordances: [testAffordance(site, "surface", translation, rotation)],
    };
  }

  /** An authored face row keeps its region, dwell and effector under the vocabulary. */
  function authored({ type, region }: IHandCase["contact"], hold: number): IAutoMovieMotionHumanHandToFace.TaskInput {
    return {
      type: "row",
      row: {
        region,
        effector: type === "touch"
          ? { surface: "indexTip", shape: "point" }
          : { surface: "palm", shape: "flat" },
        kind: type === "wipe" ? "rub" : type === "touch" ? "tap" : "hold",
        count: 1,
        hold,
        tangent: "across",
        head: 0,
        at: "atFace",
      },
    };
  }

  function instant(plan: IAutoMovieMotionHumanPrepared, name: string): number {
    const events: readonly IAutoMovieMotionEvent[] = plan.events.filter(
      (event: IAutoMovieMotionEvent): boolean => event.name === name,
    );
    assert.equal(events.length, 1, name);
    return events[0]!.time;
  }

  /** The contact aliases agree with the phrase, and the whole dwell precedes release. */
  interface IClockWindow {
    ready: number;
    relax: number;
  }

  /** Read the arrival and return boundaries on the prepared clock. */
  function checkClock(
    name: string,
    plan: IAutoMovieMotionHumanPrepared,
    arrival: string,
    dwell: number,
  ): IClockWindow {
    assert.equal(plan.decisive, arrival, `${name} decisive cue`);
    const ready: number = instant(plan, "ready");
    const strokeEnd: number = instant(plan, "strokeEnd");
    const relax: number = instant(plan, "relax");
    assert.equal(instant(plan, arrival), ready);
    assert.equal(instant(plan, "contact"), ready);
    assert.equal(instant(plan, "taskEnd"), strokeEnd);
    assert.equal(instant(plan, "release"), relax);
    assert.ok(nclose(relax - strokeEnd, dwell), `${name} keeps its ${dwell} s dwell`);
    assert.ok(ready > 0 && ready <= strokeEnd && relax < plan.end, `${name} has an approach and return`);
    for (const target of ["stand", "walk", "gesture", "putDown"] as const) {
      const cut: IAutoMovieMotionHumanInterruptRow | undefined = plan.interrupts[target]?.[0];
      assert.deepEqual(cut?.window, { start: "relax", end: 1 }, `${name} cuts to ${target} from relax`);
    }
    return { ready, relax };
  }

  /** Read the grip window and the plan's continuing prop hold. */
  function checkCustody(plan: IAutoMovieMotionHumanPrepared, prop: string): void {
    assert.ok(plan.contacts.some(
        (window: IAutoMovieMotionHumanPreparedContact): boolean =>
          window.part === "rightHand" &&
          window.kind === "grip" &&
          window.support.kind === "prop" &&
          window.support.subject === prop &&
          nclose(window.start, 0) &&
          nclose(window.end, 1),
      ), `${prop} stays gripped by the right hand throughout the act`);
    assert.ok(plan.holds.length === 1 &&
        plan.holds[0]!.side === "right" &&
        plan.holds[0]!.prop === prop &&
        nclose(plan.holds[0]!.start, 0), `${prop} continues the right hand's entry hold`);
  }

  /**
   * Keep the face-act timing when the acting hand mimes a cup or phone.
   *
   * Scenarios:
   * 1. Both mimed acts use the same arrival and release cues as the held act.
   * 2. The mime creates no prop custody and refuses when its hand is occupied.
   */
  async function checkMimedActs(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [kind, contact, dwell] of [
      ["drink", "atMouth", 1.71],
      ["phone", "atEar", 3],
    ] as const) {
      const params: IAutoMovieMotionHumanHandToFace.IParams = { kind };
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.handToFace(
        motionActionContext(body, params),
      ));
      checkClock(kind, plan, contact, dwell);
      assert.deepStrictEqual(plan.holds, [], `${kind} transfers no prop`);
      const busy: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanFace.handToFace(
            motionActionContext(body, params, { holds: { right: "bag" } }),
          ));
      assert.deepStrictEqual([busy?.kind, busy?.axis], ["affordance", "hand"], `${kind} needs a free hand`);
    }
  }

  /**
   * Hand-to-face rows preserve their cues, dwell and displayed contact.
   *
   * @evidence contracts/development/testing.md#independent-expectations The specified dwell and contact sites constrain the cues and displayed poses.
   */
  test("Hand-to-face rows preserve their cues, dwell and displayed contact", checkSelfContact);

  /**
   * Drinking and phone acts keep prop custody and their authored clocks.
   *
   * @evidence contracts/development/testing.md#independent-expectations The measured clocks and custody boundaries constrain the held acts.
   */
  test("Drinking and phone acts keep prop custody and their authored clocks", checkHeldActs);

  /**
   * Unusable hands and contact intervals are refused.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The refusals are read through the public hand-to-face template.
   */
  test("Unusable hands and contact intervals are refused", checkRefusals);

  /**
   * Mimed cup and phone acts preserve the cues without creating prop custody.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The case distinguishes mimed acts from held ones.
   */
  test("Mimed cup and phone acts preserve the cues without creating prop custody", checkMimedActs);

  /**
   * A custom hold row can name the shared contact cue as decisive.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The canonical task row and its zero stroke enter the public face template.
   * @evidence contracts/development/testing.md#independent-expectations The authored left palm and 0.8 s dwell constrain the prepared contact and release.
   */
  test("An authored contact cue and dwell play through the canonical face task", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanHandToFace.IParams = {
      kind: {
        type: "row",
        row: {
          region: "cheekRight",
          effector: { surface: "palm", shape: "flat" },
          kind: "hold",
          count: 1,
          hold: 0.8,
          tangent: "across",
          head: 0,
          at: "contact",
        },
      },
      hand: "left",
      strokeSeconds: 0,
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.handToFace(
      motionActionContext(body, params),
    ));
    assert.equal(plan.decisive, "contact");
    assert.equal(instant(plan, "contact"), instant(plan, "ready"));
    assert.equal(instant(plan, "release"), instant(plan, "relax"));
    assert.ok(nclose(instant(plan, "release") - instant(plan, "contact"), 0.8));
    assert.ok(plan.contacts.some(({ part, support }) =>
      part === "leftHand" && support.kind === "person" && support.region === "cheekLeft",
    ));
  });

  /**
   * Phone, camera and grooming rows distinguish the cued presentation and the virtual lighter target.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Public Face entries start from the same free-hand fixture, while the viewfinder action requires custody.
   * @evidence contracts/development/testing.md#independent-expectations The viewing and grooming rows have distinct decisive cues, and the lighter reaches an implied object without declaring a body contact.
   */
  test("Daily face actions keep their viewing and grooming cues", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    assert.equal(requireMotionValue(AutoMovieMotionHumanFace.checkPhone(context)).decisive, "atSheet");
    assert.equal(requireMotionValue(AutoMovieMotionHumanFace.selfie(context)).decisive, "atCamera");
    assert.equal(requireMotionValue(AutoMovieMotionHumanFace.applyLipstick(context)).decisive, "atMouth");
    assert.equal(
      requireMotionValue(AutoMovieMotionHumanFace.blowNose({ ...context, params: { head: 12 } })).decisive,
      "atNose",
    );
    const lighter: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.lightCigarette(context));
    assert.equal(lighter.decisive, "atFlame");
    assert.ok(lighter.contacts.every(({ support }) => support.kind !== "person"));
    assert.ok(((error: IAutoMovieMotionError) => error.axis === "prop")(readMotionFinding(AutoMovieMotionHumanFace.photograph({
        ...context,
        params: {
          prop: "camera",
          target: {
            type: "world",
            transform: {
              position: { x: 0.5, y: body.measure.shoulderHeight, z: 2 },
              rotation: IDENTITY.rotation,
            },
          },
        },
      }))));
  });

  /**
   * A selfie reaches farther than reading and a bowed head moves into the tissue.
   *
   * @evidence contracts/development/testing.md#independent-expectations An arm's extension and the authored bow distinguish the shown poses from reading and from a stationary head.
   */
  test("A selfie extends the acting arm and a nose wipe bows and returns", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    function extension(plan: IAutoMovieMotionHumanPrepared): number {
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const { bones } = display(
        read(instant(plan, "ready"), [], undefined, context.entry.posture),
      );
      return AutoMovieEngineVector3.distance(
        bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
        bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      );
    }
    assert.ok(
      extension(requireMotionValue(AutoMovieMotionHumanFace.selfie(context))) >
        extension(requireMotionValue(AutoMovieMotionHumanFace.checkPhone(context))),
      "the selfie extends the acting arm beyond the reading pose",
    );

    const bow: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.blowNose({
      ...context,
      params: { head: 12 },
    }));
    const readBow: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, bow);
    function flexion(t: number): number {
      const { joints }: IAutoMovieMotionHumanPosture = readBow(
        t,
        [],
        undefined,
        context.entry.posture,
      );
      return (joints.head?.[0] ?? 0) + (joints.neck?.[0] ?? 0);
    }
    assert.ok(nclose(flexion(instant(bow, "atNose")) - flexion(0), 12));
    assert.ok(nclose(flexion(bow.end), flexion(0)));
  });

  /**
   * Check the puff's dwell, bilateral face contact, and free-hand fanning.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The public daily templates report the puff's clock, the two cheek contacts and the six-beat wave's event sequence.
   * @evidence contracts/development/testing.md#independent-expectations The puff interval comes from the cited studies and the cheek names come from the staged gesture.
   */
  test("Smoking, cream and fanning preserve their distinct timing and contacts", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const smoke: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.smoke(context));
    const dwell: number = instant(smoke, "relax") - instant(smoke, "strokeEnd");
    assert.equal(smoke.decisive, "atMouth");
    assert.ok(dwell >= 1.6 && dwell <= 2.1);
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanFace.smoke(context)).events, smoke.events);

    const cream: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.applyCream({
      ...context,
      params: { hand: "left" },
    }));
    assert.equal(cream.decisive, "atFace");
    assert.deepEqual(
      cream.contacts.flatMap(({ part, support }) =>
        support.kind === "person" && (part === "leftHand" || part === "rightHand")
          ? [`${part}:${support.region}`]
          : [],
      ).sort(),
      ["leftHand:cheekLeft", "rightHand:cheekRight"],
    );
    const fan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFace.fanSelf(context));
    const wave: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanEveryday.gesture({
      ...context,
      params: { kind: "wave", count: 6 },
    }));
    assert.deepEqual(fan.events, wave.events);
    assert.equal(fan.end, wave.end);
    assert.deepEqual(fan.holds, []);
  });
});

/** The kind and anatomical region of an expected contact. */
interface IFaceContactExpectation {
  type: "touch" | "cover" | "wipe";
  region: AutoMovieHumanoidRegion;
}
