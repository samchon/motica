import assert from "node:assert/strict";
import {
  describe,
  test,
} from "vitest";
import {
  AutoMovieEngineVector3,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionPropLaunch,
  IAutoMovieMotionTarget,
  IAutoMovieProficiency,
  IAutoMovieVector3,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanThrowing,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanHousehold,
  AutoMovieMotionHumanThrowing as Throwing,
  AutoMovieMotionHumanVariation,
} from "../index";
import {
  humanFixtureBody,
} from "../internal/test/motions/humanFixtureBody";
import {
  testAffordance,
} from "../internal/test/motions/testAffordance";
import {
  AutoMovieArchetypeSphericalBall,
} from "@automovie/archetypes";
import {
  nclose,
  vclose,
} from "@automovie/config";
import {
  ballPossessions,
} from "../internal/test/motions/authoring/ballPossessions";
import {
  stockCourtPassFixture,
} from "../internal/test/motions/fixtures/stockCourtPassFixture";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionHumanRefusal,
} from "../internal/test/motions/motionHumanRefusal";
import {
  stockCourtBall,
} from "../internal/test/motions/stockCourtBall";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

const RADIUS: number = 0.085;

function ball(side: "left" | "right"): IAutoMovieMotionHumanProp {
  return {
    subject: "ball",
    frame: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
    held: { subject: "a", side, site: "grip" },
    affordances: [
      testAffordance("grip", "handle", { x: 0, y: 0, z: 0 }, undefined, {
        grip: "power",
        aperture: 2 * RADIUS,
      }),
    ],
    shapes: [
      {
        id: "ball",
        kind: "sphere",
        material: "rubber",
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        radius: RADIUS,
      },
    ],
    body: { mass: 0.29, centerOfMass: null, restitution: 0.6 },
  };
}

interface IThrown {
  /** Seconds from the throw's start to its release. */
  release: number;
  /** The release angle above the horizontal, degrees. */
  elevation: number;
  /** The launch's place, world metres. */
  point: IAutoMovieMotionPropLaunch["point"];
}

function perform(
  body: IAutoMovieMotionHumanBody,
  seed: string,
  level: IAutoMovieProficiency.Level,
  dominant: "left" | "right" = "right",
): IThrown {
  const performance: IAutoMovieMotionHumanPerformance.IView =
    new AutoMovieMotionHumanPerformance({
      seed,
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level },
          dominance: { hand: dominant },
        },
      ],
      props: [ball(dominant)],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "throwObject",
        template: AutoMovieMotionHumanThrowing.throwBall,
        params: {
          style: "overarm",
          ball: "ball",
          target: { x: 0, y: body.measure.chestHeight, z: 5 },
        },
      }).node,
    });
  const segment: IAutoMovieMotionHumanSegment = performance
    .segments("a")
    .find((s: IAutoMovieMotionHumanSegment): boolean => s.name === "throwObject")!;
  const launch: IAutoMovieMotionPropLaunch = segment.motion.launches![0]!;
  const { x, y, z } = launch.velocity;
  return {
    release: segment.motion.events.find((e) => e.name === "release")!.time,
    elevation: (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI,
    point: launch.point,
  };
}

function spread(values: readonly number[]): number {
  const mean: number = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(
    values.reduce((a, b) => a + (b - mean) * (b - mean), 0) / values.length,
  );
}

const SEEDS: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];

/*
 * The catcher's two-palm reception of the thrown ball, at the second the ball
 * crosses the target's plane, read from the throw's launch.
 */
function reception(
  context: IAutoMovieMotionHumanActionContext<{ target: IAutoMovieVector3 }>,
): ReturnType<typeof AutoMovieMotionHumanThrowing.catchObject> {
  const anchor = context.action("delivery");
  if (!anchor.success) return anchor;
  const source: IAutoMovieMotionHumanPlacedAction = anchor.value;
  const launch: IAutoMovieMotionPropLaunch = source.motion.launches[0]!;
  const dx: number = context.params.target.x - launch.point.x;
  const dz: number = context.params.target.z - launch.point.z;
  const { x, z } = launch.velocity;
  return AutoMovieMotionHumanThrowing.catchObject({
    ...context,
    params: {
      partner: "delivery",
      ball: "ball",
      intercept: (dx * x + dz * z) / (x * x + z * z),
    },
  });
}

/*
 * The catcher's give, seconds from contact to secured, at a skill and seed.
 */
function give(
  body: IAutoMovieMotionHumanBody,
  seed: string,
  level: IAutoMovieProficiency.Level,
): number {
  const target: IAutoMovieVector3 = { x: 0, y: body.measure.chestHeight, z: 4 };
  const performance: IAutoMovieMotionHumanPerformance.IView =
    new AutoMovieMotionHumanPerformance({
      seed,
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "b",
          body,
          at: { x: 0, y: 0, z: 4.6 },
          yaw: 180,
          proficiency: { type: "level", level },
        },
      ],
      props: [ball("right")],
      composition: AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "throwObject",
          anchor: "delivery",
          template: AutoMovieMotionHumanThrowing.throwBall,
          params: { style: "toss", ball: "ball", target },
        })
        .with(
          AutoMovieMotionHumanChain.subject("b").play({
            name: "catchObject",
            template: reception,
            params: { target },
            catching: { prop: "ball", hands: ["left", "right"] },
          }),
        ).node,
    });
  const caught: IAutoMovieMotionHumanSegment = performance
    .segments("b")
    .find((s: IAutoMovieMotionHumanSegment): boolean => s.name === "catchObject")!;
  const at = (name: string): number =>
    caught.motion.events.find((e) => e.name === name)!.time;
  return at("secured") - at("contact");
}

describe("AutoMovieMotionHumanThrowing", () => {
  test("a styled throw replays its seed and varies by another", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const first: IThrown = perform(body, "s1", "trained");
    assert.deepEqual(perform(body, "s1", "trained"), first, "one seed replays");
    const second: IThrown = perform(body, "s2", "trained");
    assert.ok(
      Math.abs(second.elevation - first.elevation) > 0.1 ||
        Math.abs(second.release - first.release) > 1e-3,
      `another seed throws otherwise: ${JSON.stringify([first, second])}`,
    );
  });

  test("a novice's release angle and time spread wider than an elite's", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const novice: IThrown[] = SEEDS.map((seed) => perform(body, seed, "novice"));
    const elite: IThrown[] = SEEDS.map((seed) => perform(body, seed, "elite"));
    for (const [name, read] of [
      ["elevation", (t: IThrown): number => t.elevation],
      ["release", (t: IThrown): number => t.release],
    ] as const) {
      const wide: number = spread(novice.map(read));
      const narrow: number = spread(elite.map(read));
      assert.ok(wide > narrow, `${name}: novice ${wide} against elite ${narrow}`);
    }
    assert.ok(
      spread(novice.map((t) => t.release)) > 0 &&
        novice.every((t) => t.release > 0),
    );
  });

  test("a catch's give replays its seed, varies by another, and spreads wider for a novice", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const first: number = give(body, "s1", "trained");
    assert.equal(give(body, "s1", "trained"), first, "one seed replays");
    assert.notEqual(give(body, "s2", "trained"), first, "another seed gives otherwise");
    const novice: number = spread(SEEDS.map((seed) => give(body, seed, "novice")));
    const elite: number = spread(SEEDS.map((seed) => give(body, seed, "elite")));
    assert.ok(novice > elite, `give time: novice ${novice} against elite ${elite}`);
  });

  test("an unnamed throwing hand is the performer's dominant hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const left: IThrown = perform(body, "s1", "trained", "left");
    const right: IThrown = perform(body, "s1", "trained", "right");
    assert.ok(
      left.point.x > right.point.x,
      `the left hand releases on the body's left (+X): ${left.point.x} against ${right.point.x}`,
    );
    assert.ok(AutoMovieEngineVector3.length(left.point) > 0);
  });
});

describe("sport stride ball display", () => {
  interface IDelivery {
    side: AutoMovieHumanSide;
    yaw: number;
  }

  /**
   * Display a single-stride sports-ball delivery as played in a film.
   *
   * Scenarios:
   *
   * 1. A right-handed delivery and a left-handed delivery at a turned heading
   *    each lift the opposite ankle, plant it ahead and keep it there through
   *    release, while the rear ankle holds its original placement.
   * 2. The ball remains at its material grip through the release cue, travels
   *    through the authored world point at the stated release speed and gives
   *    the same display out of order.
   * 3. The plan's contacts state that stance and custody: the rear foot
   *    planted through release, the lead foot lifted mid-stride and planted
   *    through release, the hand's grip on the ball until the release cue.
   * 4. A forward point beyond the supplied speed produces a typed aim refusal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the displayed contacts, custody, launch, planned contact windows, read order and range refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the public stride template through the film and checks resolved bones, ball frames, cue time and the plan's contact windows.
   * @evidence contracts/development/testing.md#independent-expectations Uses the authored stride and heading, the material offset in the entered wrist, the authored world point and the film contact tolerances.
   */
  test("Display a single-stride sports-ball delivery as played in a film", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const shapes = model.shapes();
    const sphere = shapes[0];
    if (sphere?.kind !== "sphere") throw new Error("The tennis ball needs a sphere.");
    const sphereCentre: IAutoMovieVector3 = sphere.transform.position;
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      affordances: model.affordances,
      shapes,
      body: model.body,
    };
    const origin: IAutoMovieVector3 = { x: 0.7, y: 0, z: -0.3 };
    const stride: number = 0.28;
    const speed: number = 5;
    const plant: number = 0.4;
    const release: number = 0.65;
    const cases: readonly IDelivery[] = [
      { side: "right", yaw: 0 },
      { side: "left", yaw: 41 },
    ];

    for (const row of cases) {
      const yaw: number = (row.yaw * Math.PI) / 180;
      const forward: IAutoMovieVector3 = {
        x: Math.sin(yaw),
        y: 0,
        z: Math.cos(yaw),
      };
      const left: IAutoMovieVector3 = { x: forward.z, y: 0, z: -forward.x };
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        { ...origin, y: body.measure.chestHeight },
        forward,
        1.55,
      );
      const take: AutoMovieMotionHumanPerformance = film(row, target);
      const label: string = `${row.side} hand at ${row.yaw} degrees`;
      const [flight] = take.flights(ball.subject);
      if (flight === undefined) throw new Error(`${label} should launch the ball.`);
      assert.ok(nclose(flight.launch, release, 1e-9), `${label} launch seconds`);
      assert.ok(nclose(
          AutoMovieEngineVector3.length(flight.published.velocity),
          speed,
          1e-9,
        ), `${label} planned launch speed`);
      assert.ok(nclose(
          AutoMovieEngineVector3.length(flight.projectile.velocity),
          speed,
          1e-9,
        ), `${label} displayed launch speed`);

      const bones: (time: number) => IAutoMovieResolvedBones = take.bones(
        "thrower",
      );
      const show: (time: number) => IAutoMovieRigidTransform = take.prop(
        ball.subject,
      );
      const lead: number = AutoMovieEngineBoneIndex[row.side === "left"
        ? "rightFoot"
        : "leftFoot"];
      const rear: number = AutoMovieEngineBoneIndex[`${row.side}Foot`];
      const hand: number = AutoMovieEngineBoneIndex[`${row.side}Hand`];
      const shoulder: number = AutoMovieEngineBoneIndex[`${row.side}UpperArm`];
      const opening: IAutoMovieResolvedBones = bones(0);
      const landed: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        opening[lead]!.worldPosition,
        forward,
        stride,
      );
      assert.ok(bones(plant / 2)[lead]!.worldPosition.y > opening[lead]!.worldPosition.y + AutoMovieEngineFilmTolerance.SITE, `${label} lifts the opposite ankle`);
      for (const time of [
        plant,
        (plant + release) / 2,
        release,
        release + 0.04,
      ]) {
        const pose: IAutoMovieResolvedBones = bones(time);
        assert.ok(vclose(
            pose[lead]!.worldPosition,
            landed,
            AutoMovieEngineFilmTolerance.SLIP,
          ), `${label} keeps the landed ankle at ${time} seconds`);
        assert.ok(vclose(
            pose[rear]!.worldPosition,
            opening[rear]!.worldPosition,
            AutoMovieEngineFilmTolerance.SLIP,
          ), `${label} keeps the rear ankle at ${time} seconds`);
      }
      const delivered: IAutoMovieResolvedBones = bones(release);
      const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        delivered[hand]!.worldPosition,
        delivered[shoulder]!.worldPosition,
      );
      const outward: number = AutoMovieEngineVector3.dot(arm, left) * (row.side === "left" ? 1 : -1);
      assert.ok(arm.y > 0 && outward > 0, `${label} delivers over its own shoulder`);

      const offset: IAutoMovieVector3 = gripAt(0);
      for (const time of [plant / 2, plant, release - 1 / 240, release])
        assert.ok(vclose(gripAt(time), offset, AutoMovieEngineFilmTolerance.SITE), `${label} keeps the material grip at ${time} seconds`);

      const launched: IAutoMovieVector3 = centre(release);
      assert.ok(vclose(
          flight.projectile.origin,
          launched,
          AutoMovieEngineFilmTolerance.SITE,
        ), `${label} flies from the displayed sphere centre`);
      const along: number = AutoMovieEngineVector3.dot(
        flight.projectile.velocity,
        forward,
      );
      const distance: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(target, launched),
        forward,
      );
      const arrival: number = release + distance / along;
      assert.ok(arrival > release && arrival < Math.min(flight.end, take.end), `${label} arrives in flight during the take`);
      const shown: IAutoMovieVector3 = centre(arrival);
      assert.ok(vclose(shown, target, AutoMovieEngineFilmTolerance.SITE), `${label} reaches the world aim`);
      centre(plant / 2);
      centre(0);
      assert.ok(vclose(centre(arrival), shown, 1e-9) &&
        vclose(bones(release)[lead]!.worldPosition, delivered[lead]!.worldPosition, 1e-9), `${label} replays the same ball and plant`);
      // The plan states the stance the display shows: the rear foot planted
      // from the start through release, the lead foot lifted mid-stride and
      // planted again before release, and the throwing hand's grip on the
      // ball ending at the release cue.
      const delivery: IAutoMovieMotionHumanSegment = take.segments("thrower")[0]!;
      const share = (time: number): number =>
        (time - delivery.entryTime) / delivery.motion.end;
      const planted = (bone: "leftFoot" | "rightFoot", from: number, to: number): boolean =>
        delivery.motion.contacts.some(
          (c): boolean => c.part === bone && c.kind === "plant" &&
            c.start <= share(from) + 1e-9 && c.end >= share(to) - 1e-9,
        );
      const leadFoot = row.side === "left" ? "rightFoot" : "leftFoot";
      assert.ok(planted(`${row.side}Foot`, 0, release), `${label} plans the rear foot planted through release`);
      assert.ok(!planted(leadFoot, plant / 2, plant / 2) && planted(leadFoot, (plant + release) / 2, release), `${label} plans the lead foot lifted, then planted through release`);
      assert.ok(delivery.motion.contacts.some(
          (c): boolean => c.part === `${row.side}Hand` && c.kind === "grip" &&
            c.support.kind === "prop" && c.support.subject === ball.subject &&
            c.start <= 1e-9 && nclose(c.end, share(release), 1e-9),
        ), `${label} plans the grip on the ball until the release cue`);

      function centre(time: number): IAutoMovieVector3 {
        const frame: IAutoMovieRigidTransform = show(time);
        return AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, sphereCentre),
        );
      }

      function gripAt(time: number): IAutoMovieVector3 {
        const wrist = bones(time)[hand]!;
        return AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
          AutoMovieEngineVector3.subtract(centre(time), wrist.worldPosition),
        );
      }
    }

    const missed: AutoMovieMotionHumanPerformance = film(cases[0]!, { ...origin, y: 8, z: origin.z + 1.55 });
    const [refusal]: typeof missed.errors = missed.errors;
    assert.deepStrictEqual(
      [refusal?.kind, refusal?.axis],
      ["reach", "target"],
      `unreachable world point: ${JSON.stringify(missed.errors)}`,
    );

    function film(row: IDelivery, target: IAutoMovieVector3): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "stride-ball-display",
        performers: [{ subject: "thrower", body, at: origin, yaw: row.yaw,
          proficiency: { type: "level", level: "trained" } }],
        props: [{ ...ball, held: { subject: "thrower", side: row.side, site: "grip" } }],
        composition: AutoMovieMotionHumanChain.subject("thrower").play({
          name: "throwObject",
          anchor: "delivery",
          template: AutoMovieMotionHumanThrowing.strideThrow,
          params: { side: row.side, ball: ball.subject, stride, target, speed },
        }).node,
      });
    }
  });
});

describe("sport styled ball display", () => {
  interface ICase {
    style: AutoMovieMotionHumanThrowing.IStyledThrow["style"];
    side: AutoMovieHumanSide;
    /** The style's time to release for an elite, seconds. */
    release: number;
    /** The style's release angle, degrees. */
    elevation: number;
    /** The most the release angle departs from `elevation`, degrees. */
    bound: number;
    above: boolean;
  }

  /**
   * Read the released sports ball and planted thrower through the film display.
   *
   * Scenarios:
   *
   * 1. The overarm, underarm and toss rows release at their own heights. A
   *    trained thrower's release second lies within the two-spread envelope
   *    of the style's time read at trained skill, and the displayed launch
   *    elevation within two of the trained angle deviation (and the style's
   *    bound) of the style's angle, both from the style contract on
   *    `IStyledThrow.style`. The ball leaves the hand at the throw's
   *    `release` cue, and the displayed tilt equals the reported draw. A
   *    left-handed underarm delivery uses its own side of the body. The
   *    displayed ball reaches the authored target.
   * 2. The ball stays with the hand through wind-up and moves continuously
   *    into flight. The feet remain planted and reads replay out of order.
   * 3. A target above the overarm release line produces a typed reach refusal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the styled deliveries, displayed contact, read order and refusal covered.
   * @evidence contracts/development/testing.md#behavioral-verification Plays a spherical ball through the public chain and performance and reads the displayed ball and resolved body bones.
   * @evidence contracts/development/testing.md#independent-expectations Uses authored world targets, each style's stated angle, time and skill ranges read in closed form at the trained level's smoothstep share, the variation's two-spread truncation and style share, side and shoulder relations, the shared film tolerances and sampled displayed positions.
   */
  test("Read the released sports ball and planted thrower through the film display", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const shapes = model.shapes();
    const sphere = shapes[0];
    if (sphere?.kind !== "sphere") throw new Error("The tennis ball needs a sphere.");
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      affordances: model.affordances,
      shapes,
      body: model.body,
    };
    const cases: readonly ICase[] = [
      {
        style: "overarm",
        side: "right",
        release: 0.65,
        elevation: 20,
        bound: 10,
        above: true,
      },
      {
        style: "underarm",
        side: "left",
        release: 0.6,
        elevation: 40,
        bound: 12,
        above: false,
      },
      { style: "toss", side: "right", release: 0.5, elevation: 50, bound: 12, above: false },
    ];
    // `trained` is 2/3 of the skill axis, read through the smoothstep
    // 3 p^2 - 2 p^3 (`IAutoMovieProficiency`).
    const trained: number = 3 * (2 / 3) ** 2 - 2 * (2 / 3) ** 3;
    const skilled = (novice: number, elite: number): number =>
      novice + (elite - novice) * trained;
    // The angle deviation at trained skill; its draw is truncated at two.
    const deviation: number = skilled(6, 2.5);
    // A quantity's draw joins the style's and the take's, each truncated at
    // two spreads, in the variance shares `STYLE` and the rest.
    const spreads: number =
      2 * (Math.sqrt(AutoMovieMotionHumanVariation.STYLE) +
        Math.sqrt(1 - AutoMovieMotionHumanVariation.STYLE));
    const target: IAutoMovieVector3 = {
      x: 0,
      y: body.measure.chestHeight,
      z: 1.45,
    };
    function film(row: ICase, point: IAutoMovieVector3): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "styled-ball-display",
        performers: [{ subject: "thrower", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
          proficiency: { type: "level", level: "trained" } }],
        props: [{ ...ball, held: { subject: "thrower", side: row.side, site: "grip" } }],
        composition: AutoMovieMotionHumanChain.subject("thrower").play({
          name: "throwObject",
          anchor: "delivery",
          template: AutoMovieMotionHumanThrowing.throwBall,
          params: { ball: ball.subject, style: row.style, side: row.side, target: point },
        }).node,
      });
    }

    for (const row of cases) {
      const take: AutoMovieMotionHumanPerformance = film(row, target);
      const [flight]: readonly IAutoMovieMotionHumanPropFlight.IFlight[] =
        take.flights(ball.subject);
      if (flight === undefined) throw new Error(`${row.style} should launch the ball.`);
      // The time to release read at trained skill: a fifth longer than the
      // style's for a novice, the style's for an elite, scattered 8 % to 3 %.
      const delivery: IAutoMovieMotionHumanSegment = take.segments("thrower")[0]!;
      const release: number = flight.launch;
      const mean: number = skilled(1.2 * row.release, row.release);
      const scatter: number = mean * skilled(0.08, 0.03) * spreads;
      const delivered: number = release - delivery.entryTime;
      assert.ok(Math.abs(delivered - mean) <= scatter + 1e-9,
        `${row.style} releases ${delivered} s in, within ${scatter} s of ${mean} s`);
      // The ball leaves the hand at the throw's own `release` cue.
      const cue = delivery.motion.events.find((event): boolean => event.name === "release");
      assert.ok(cue !== undefined, row.style + " cues its release");
      assert.ok(nclose(delivery.entryTime + cue.time, release, 1e-9), row.style + " launches at its release cue");
      const show: (time: number) => IAutoMovieRigidTransform = take.prop(
        ball.subject,
      );
      function centre(t: number): IAutoMovieVector3 {
        const frame: IAutoMovieRigidTransform = show(t);
        return AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(
            frame.rotation,
            sphere!.transform.position,
          ),
        );
      }
      const bones: ReturnType<typeof take.bones> = take.bones("thrower");
      const hand: number = AutoMovieEngineBoneIndex[`${row.side}Hand`];
      const shoulder: number = AutoMovieEngineBoneIndex[`${row.side}UpperArm`];
      const pose = bones(release);
      const wrist: IAutoMovieVector3 = pose[hand]!.worldPosition;
      const upper: IAutoMovieVector3 = pose[shoulder]!.worldPosition;
      assert.ok((wrist.y > upper.y) === row.above &&
        (row.side === "left" ? wrist.x > upper.x : wrist.x < upper.x), row.style + " uses its own shoulder and height");
      for (const foot of [AutoMovieEngineBoneIndex.leftFoot, AutoMovieEngineBoneIndex.rightFoot])
        assert.ok(AutoMovieEngineVector3.distance(bones(0)[foot]!.worldPosition, pose[foot]!.worldPosition) <=
            AutoMovieEngineFilmTolerance.SLIP, row.style + " stance");

      function heldOffset(t: number): IAutoMovieVector3 {
        const wrist = bones(t)[hand]!;
        return AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
          AutoMovieEngineVector3.subtract(centre(t), wrist.worldPosition),
        );
      }
      assert.ok(AutoMovieEngineVector3.distance(heldOffset(0), heldOffset(release / 2)) <=
          AutoMovieEngineFilmTolerance.SITE, row.style + " keeps its material grip");

      const h: number = 1 / 240;
      const p: IAutoMovieVector3 = centre(release);
      const a: IAutoMovieVector3 = centre(release + h);
      const b: IAutoMovieVector3 = centre(release + 2 * h);
      const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.scale(AutoMovieEngineVector3.subtract(a, p), 3),
          AutoMovieEngineVector3.subtract(b, a),
        ),
        1 / (2 * h),
      );
      const before: IAutoMovieVector3 = centre(release - h);
      const extrapolated: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        before,
        AutoMovieEngineVector3.scale(velocity, h),
      );
      assert.ok(AutoMovieEngineVector3.distance(extrapolated, p) <= AutoMovieEngineFilmTolerance.JUMP, row.style + " joins the grip and flight");
      // The style's angle tilted at most two trained deviations, and never
      // past the style's bound; the displayed tilt is the reported draw.
      const elevation: number = Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z)) * 180 / Math.PI;
      const tilted: number = Math.abs(elevation - row.elevation);
      assert.ok(tilted <= Math.min(row.bound, 2 * deviation) + 0.1,
        `${row.style} launches ${tilted} degrees off ${row.elevation}, within ${Math.min(row.bound, 2 * deviation)}`);
      const tilt = delivery.motion.variations?.find(
        (use): boolean => use.key === `throwBall.${row.style}.elevation`,
      );
      assert.ok(tilt !== undefined, row.style + " reports its elevation draw");
      assert.ok(nclose(tilted, tilt.value, 0.1), row.style + " displays its reported tilt");
      const arrival: number = release + (target.z - p.z) / velocity.z;
      const shown: IAutoMovieVector3 = centre(arrival);
      assert.ok(AutoMovieEngineVector3.distance(shown, target) <= 0.01, row.style + " reaches the authored target");
      centre(release / 2);
      centre(0);
      assert.ok(vclose(centre(arrival), shown, 1e-9), row.style + " replays the same displayed ball");
    }

    const [refusal] = film(cases[0]!, { ...target, y: 5 }).errors;
    assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["reach", "target"], "unreachable elevation");
  });
});

describe("sport throwing catch object", () => {
  /**
   * Catch a staged basketball pass with both palms at its authored flight time.
   *
   * Scenarios:
   *
   * 1. The displayed ball moves to the pass target at the catch cue, 0.4 s
   *    after release. Both hands take custody of that physical launch there.
   * 2. The same ball passes from the passer's hold through its launch into
   *    the receiver's caught hold, which lasts from the contact cue through
   *    `held`, and both receiving palms share that custody.
   */
  test("Catch a staged basketball pass with both palms at its authored flight time", async () => {
    const { ball, cast, chestPass } = await stockCourtPassFixture();
    const target: IAutoMovieVector3 = { x: 0, y: 1.33, z: 1.14 };
    const intercept: number = 0.4;
    const passer = chestPass(0.25, target, 0.1);
    const receiver = AutoMovieMotionHumanChain.subject("receiver").play({
      name: "catchObject",
      template: Throwing.catchObject,
      params: { partner: "pass", ball: ball.subject, intercept },
      catching: { prop: ball.subject, hands: ["left", "right"] },
    });
    const take = new AutoMovieMotionHumanPerformance({
      seed: "court-witness",
      performers: [cast("passer", 0, 0, 0), cast("receiver", 0, 1.57, 180)],
      props: [ball],
      composition: passer.with(receiver).node,
    });

    const flight = take.flights(ball.subject)[0]!;
    const receipt = take.segments("receiver")[0]!;
    const contact = receipt.motion.events.find(({ name }) => name === "contact")!;
    const held = receipt.motion.events.find(({ name }) => name === "held")!;
    const at: number = flight.launch + intercept;
    assert.deepStrictEqual(receipt.motion.decisive, "contact", "contact is decisive");
    assert.ok(flight.published.sphere !== undefined &&
        flight.source.id === "pass" &&
        flight.capturedAt !== undefined &&
        nclose(flight.capturedAt, at, 1e-9) &&
        nclose(receipt.offset + contact.time, at, 1e-9), "the physical launch is captured at the authored second");
    const shown = take.prop(ball.subject);
    const sphere = ball.shapes?.[0];
    if (sphere?.kind !== "sphere") throw new Error("The stock ball needs a sphere");
    const centreAt = (time: number): IAutoMovieVector3 => {
      const frame = shown(time);
      return AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(
          frame.rotation,
          sphere.transform.position,
        ),
      );
    };
    const incoming: IAutoMovieVector3 = centreAt(at - 1 / 48);
    const received: IAutoMovieVector3 = centreAt(at);
    assert.ok(incoming.z < target.z && vclose(received, target, 0.005), "the displayed sphere centre arrives from the front");

    const play = take.play(ball.subject);
    assert.deepStrictEqual(ballPossessions(play), ["hold:passer:false", "launch:passer", "hold:receiver:true"], "the same ball passes between performers");
    const caught = play.events.find(
      (event) => event.kind === "hold" && event.caught,
    );
    assert.ok(caught?.kind === "hold" &&
        nclose(caught.start, at, 1e-9) &&
        caught.end >= receipt.offset + held.time, "custody lasts from contact through held");
    assert.deepStrictEqual(receipt.motion.holds
        .filter(
          ({ caught }): boolean => caught?.launch === flight.published,
        )
        .map(({ side }) => side), ["left", "right"], "the two receiving palms share custody");
  });
});

describe("throwing release drop", () => {
  /** The authored wait before releasing the ball, in seconds. */
  const PAUSE: number = 0.15;

  const CLOCK_ERROR: number = 1e-9;

  /**
   * A performer picks up a basketball, stands still, then opens the holding hand.
   *
   * Scenarios:
   *
   * 1. The silent hold precedes the action's sole cue, `dropped`.
   * 2. The pickup grips the ball and the right-hand grip ends at that cue.
   * 3. The ball begins its only flight 0.15 s into the drop and falls.
   * 4. An actor without custody cannot drop the ball.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the hold, release, flight and custody refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the public household drop after a pickup and reads its cue, displayed contacts and ball frame.
   * @evidence contracts/development/testing.md#independent-expectations The authored hold fixes the release second, gravity lowers the ball after release and an empty hand must refuse.
   */
  test("A performer picks up a basketball, stands still, then opens the holding hand", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "a",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "elite" },
    };
    const ball: IAutoMovieMotionHumanProp = stockCourtBall();
    const stand = {
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.5 },
    } as const;
    const release = {
      name: "dropObject",
      template: AutoMovieMotionHumanHousehold.dropObject,
      params: {
        prop: "ball",
        side: "right",
        holdSeconds: PAUSE,
        openSeconds: PAUSE,
      },
      anchor: "drop",
    } as const;
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "release-drop",
        performers: [actor],
        props: [ball],
        composition: AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "pickUp",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "ball", handle: "grip", lift: 0 },
          })
          .play(stand)
          .play(release)
          .play(stand).node,
      });
    const drop: IAutoMovieMotionHumanSegment = take
      .segments("a")
      .find((segment: IAutoMovieMotionHumanSegment) => segment.id === "drop")!;
    assert.deepStrictEqual(drop.motion.events.map((event) => event.name), ["dropped"], "the drop publishes only its release cue");

    const display = take.frame({ people: [{ subject: "a", contacts: true }] });
    assert.ok(display.success && display.value !== null);
    const grips: readonly IAutoMovieMotionHumanPerformance.IPlacedContact[] =
      display.value.contacts.filter(
        ({ contact }): boolean =>
          contact.kind === "grip" &&
          contact.part === "rightHand" &&
          contact.support.kind === "prop" &&
          contact.support.subject === "ball",
      );
    const cue: number = requireHumanValidation(take.time({ of: "drop", event: "dropped" }));
    assert.ok(grips.some(({ start }): boolean => start < drop.entryTime) &&
        grips.some(
          ({ start, end }): boolean =>
            nclose(start, drop.entryTime, CLOCK_ERROR) &&
            nclose(end, cue, CLOCK_ERROR),
        ) &&
        grips.every(({ end }): boolean => end <= cue + CLOCK_ERROR), "the pickup grips the ball and the drop holds it until release");

    const flights: readonly IAutoMovieMotionHumanPropFlight.IFlight[] =
      take.flights("ball");
    assert.deepStrictEqual(flights.map(({ source }): string => source.id), ["drop"], "one flight starts from the drop");
    assert.ok(nclose(cue, drop.offset + PAUSE, CLOCK_ERROR) &&
        nclose(flights[0]!.launch, cue, CLOCK_ERROR), "the flight begins at the cue after the authored hold");
    const shownBall = take.prop("ball");
    assert.ok(shownBall(cue + PAUSE / 2).position.y < shownBall(cue).position.y - 0.01, "the displayed ball falls during the opening phase");

    assert.ok(motionHumanRefusal(
        (): AutoMovieMotionHumanPerformance =>
          new AutoMovieMotionHumanPerformance({
            seed: "release-empty",
            performers: [actor],
            props: [ball],
            composition: AutoMovieMotionHumanChain.subject("a").play(release).node,
          }),
        { act: "dropObject", kind: "affordance", axis: "prop" },
      ), "the empty hand has no ball to drop");
  });
});

describe("sport throwing template plan", () => {
  /**
   * Synchronize the planned arm delivery, ball custody and release cue.
   *
   * Scenarios:
   *
   * 1. A held tennis ball leaves at 0.4 s in a one-second delivery. Its grip
   *    ends at launch, both feet stay planted, and the standing cut opens.
   * 2. An implied delivery keeps the same cue and arm track with a free hand.
   * 3. A nonstanding base, an overlay, missing or shared custody and an
   *    occupied implied hand are refused. So are zero speed and follow-through.
   * 4. The seed replays the launch and the posture reads independently of order.
   */
  test("Synchronize the planned arm delivery, ball custody and release cue", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const options: motionActionContext.IOptions = {
      offset: 4,
      seed: "sports-throw",
      posture: {
        root: { x: 0, y: 0, z: 0 },
        yaw: 0,
        pitch: 0,
        roll: 0,
        joints: {},
        limbs: {},
      },
    };
    const entry = motionActionContext(body, {}, options).entry;
    const bones: IAutoMovieResolvedBones = body.poseResolution
      .prepareBones(["rightUpperArm", "rightHand"])
      .map(entry.pose);
    const shoulder = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const hand = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const implied: AutoMovieMotionHumanThrowing.IThrow = {
      side: "right",
      release: {
        position: {
          x: shoulder.x - 0.12,
          y: shoulder.y - 0.16,
          z: shoulder.z + 0.34,
        },
        rotation: hand.worldRotation,
      },
      velocity: { x: 0, y: 0.75, z: 3 },
      deliver: 0.4,
      recover: 0.6,
      follow: 0.08,
    };
    const ball = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const held: motionActionContext.IOptions = {
      ...options,
      holds: { right: "ball" },
      carried: {
        right: {
          position: { x: 0, y: 0, z: 0.04 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      props: [
        {
          subject: "ball",
          frame: implied.release,
          points: {},
          shapes: ball.shapes(),
          body: ball.body,
        },
      ],
    };
    const actual: AutoMovieMotionHumanThrowing.IThrow = {
      ...implied,
      ball: "ball",
    };
    const { pass } = AutoMovieMotionHumanThrowing;
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(pass(
      motionActionContext(body, actual, held),
    ));
    const rehearsal: IAutoMovieMotionHumanPrepared = requireMotionValue(pass(
      motionActionContext(body, implied, options),
    ));
    for (const delivery of [plan, rehearsal]) {
      assert.ok(nclose(delivery.end, 1, 1e-9), "one-second action");
      assert.deepStrictEqual(delivery.decisive, "release", "release is decisive");
      assert.deepStrictEqual(delivery.events.map(({ name }) => name), ["release", "contact"], "delivery cues");
      assert.ok(delivery.events.every(({ time }) => nclose(time, 0.4, 1e-9)), "cues coinciding at the fixed release second");
      assert.deepStrictEqual(delivery.tracks.flatMap((track) =>
          track.type === "limb" ? [track.limb] : [],
        ), ["rightArm"], "right throwing arm");
      const plants = delivery.contacts.filter(({ kind }) => kind === "plant");
      assert.deepStrictEqual(plants.map(({ part }) => part), ["leftFoot", "rightFoot"], "both feet planted");
      assert.ok(plants.every(
          ({ start, end }) => nclose(start, 0, 1e-9) && nclose(end, 1, 1e-9),
        ), "feet stay planted through the return");
      assert.deepStrictEqual(delivery.interrupts.stand?.[0]?.window, { start: "release", end: 1 }, "cut opens on release");
    }
    assert.deepStrictEqual(plan.launches.map(({ prop }) => prop), ["ball"], "one ball launch");
    const launch: IAutoMovieMotionPropLaunch = plan.launches[0]!;
    assert.ok(nclose(launch.time, 0.4, 1e-9), "action-local launch");
    assert.ok(vclose(launch.velocity, actual.velocity), "uses the authored world velocity");
    assert.ok(launch.sphere !== undefined &&
        nclose(launch.sphere.radius, ball.dimensions.diameter! / 2), "spherical flight");
    const grips = plan.contacts.filter(({ kind }) => kind === "grip");
    assert.deepStrictEqual(grips.map(({ part }) => part), ["rightHand"], "only the delivering hand holds the ball");
    assert.ok(nclose(grips[0]!.start, 0, 1e-9) && nclose(grips[0]!.end, 0.4, 1e-9), "the entry grip ends at release");
    assert.deepStrictEqual(plan.holds.length, 0, "ball stays released");
    assert.deepStrictEqual([
        rehearsal.launches.length,
        rehearsal.contacts.filter(({ kind }) => kind === "grip").length,
      ], [0, 0], "no implied launch or grip");

    const cases = [
      { params: actual, fixture: options, kind: "affordance", axis: "ball" },
      {
        params: actual,
        fixture: { ...held, base: { kind: "airborne" } },
        kind: "base",
        axis: "base",
      },
      {
        params: actual,
        fixture: { ...held, holds: { left: "ball", right: "ball" } },
        kind: "affordance",
        axis: "ball",
      },
      { params: implied, fixture: held, kind: "affordance", axis: "side" },
      {
        params: { ...actual, velocity: { x: 0, y: 0, z: 0 } },
        fixture: held,
        kind: "parameter",
        axis: "drive.speed",
      },
      {
        params: { ...actual, follow: 0 },
        fixture: held,
        kind: "parameter",
        axis: "follow",
      },
    ] as const;
    for (const { params, fixture, kind, axis } of cases) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        pass(motionActionContext(body, params, fixture)),
      );
      assert.deepStrictEqual([refusal?.kind, refusal?.axis], [kind, axis], axis);
    }
    const overlay: ReturnType<typeof readMotionFinding> = readMotionFinding(
        pass({
          ...motionActionContext(body, implied, options),
          carrier: {
            name: "walk",
            posture: () => entry.posture,
            frame: () => {
              throw new Error(
                "A planted delivery must refuse before sampling its carrier.",
              );
            },
          },
        }),
    );
    assert.deepStrictEqual([overlay?.kind, overlay?.axis], ["base", "over"], "carrier");

    const replay: IAutoMovieMotionHumanPrepared = requireMotionValue(pass(motionActionContext(body, actual, held)));
    assert.ok(vclose(replay.launches[0]!.point, launch.point), "seeded release repeats");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const first = read(0.4, [], ["rightArm"]).joints.rightUpperArm!;
    read(0.85, [], ["rightArm"]);
    read(0.15, [], ["rightArm"]);
    const last = read(0.4, [], ["rightArm"]).joints.rightUpperArm!;
    assert.ok(first.every((angle, i) => nclose(angle, last[i]!, 1e-9)), "release pose is order independent");
  });
});

describe("sport throwing a held prop", () => {
  /**
   * Throw what the hand holds at a screenplay target.
   *
   * Scenarios:
   *
   * 1. A held bottle, a capsule and no sphere, thrown overarm at a world point
   *    4 m ahead at chest height, launches once at `release`, rising within
   *    the overarm delivery's angles (20 degrees, 10 either side) and heading
   *    from its launch point toward the point.
   * 2. With no prop named, the dominant right hand's bottle flies the same way.
   * 3. An empty throwing hand refuses `affordance` on `prop`; a rugby pass, an
   *    implement and a flight attitude refuse `parameter` on `style`,
   *    `implement` and `attitude`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the thrown prop, the launch, its angle range and heading, and each refusal's axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is called on an in-memory standing entry holding the bottle and its plan's launch is read.
   * @evidence contracts/development/testing.md#independent-expectations The angle range is the documented overarm style's, and the heading is computed in the test from the launch point and the target.
   */
  test("Throw a held bottle overarm at a point, and refuse what no planted delivery composes", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    const bottle: IAutoMovieMotionHumanProp = {
      subject: "bottle",
      frame: { position: { x: -0.2, y: 0.8, z: 0.1 }, rotation: identity },
      points: {},
      shapes: [
        {
          id: "bottle",
          kind: "capsule",
          material: "glass",
          transform: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
          radius: 0.035,
          halfLength: 0.09,
        },
      ],
      body: { mass: 0.45, centerOfMass: null, restitution: 0.3 },
    };
    const held: motionActionContext.IOptions = {
      seed: "held-throw",
      holds: { right: "bottle" },
      carried: { right: { position: { x: 0, y: 0, z: 0.04 }, rotation: identity } },
      props: [bottle],
    };
    const point: IAutoMovieVector3 = { x: 0, y: body.measure.chestHeight, z: 4 };
    const target: IAutoMovieMotionTarget = { kind: "point", frame: "world", at: point };
    for (const params of [
      { target, prop: "bottle", style: "overarm" },
      { target },
    ] as const) {
      const plan = requireMotionValue(Throwing.throwObject(
        motionActionContext(body, params, held),
      ));
      assert.deepStrictEqual(plan.launches.map(({ prop }) => prop), ["bottle"], "the bottle is launched");
      const launch: IAutoMovieMotionPropLaunch = plan.launches[0]!;
      const release: number = plan.events.find(({ name }) => name === "release")!.time;
      assert.ok(nclose(launch.time, release, 1e-9), "it leaves the hand at release");
      const { x, y, z } = launch.velocity;
      const elevation: number = (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
      assert.ok(elevation >= 10 && elevation <= 30, `it rises at ${elevation.toFixed(1)} degrees`);
      const heading: number = Math.atan2(point.x - launch.point.x, point.z - launch.point.z);
      assert.ok(Math.abs(Math.atan2(x, z) - heading) < 0.05, "it heads for the point");
    }
    const refusals = [
      [{ target }, { ...held, holds: {}, carried: {} }, "affordance", "prop"],
      [{ target, style: "rugby" }, held, "parameter", "style"],
      [{ target, implement: { prop: "sling", point: "pouch" } }, held, "parameter", "implement"],
      [{ target, attitude: { kind: "turns" } }, held, "parameter", "attitude"],
    ] as const;
    for (const [params, options, kind, axis] of refusals) {
      const declined = Throwing.throwObject(motionActionContext(body, params, options));
      const refusal = readMotionFinding(declined);
      assert.equal(declined.value, null);
      assert.deepStrictEqual([refusal.kind, refusal.axis], [kind, axis], axis);
    }
  });
});
