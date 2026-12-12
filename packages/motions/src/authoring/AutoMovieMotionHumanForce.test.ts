import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSustainedForce,
  IAutoMovieMotionHumanSustainedForceConstant,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanForce } from "./AutoMovieMotionHumanForce";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * The force exchange's owner computes the pull, the break and the resistance
 * by the inverted pendulum's closed forms, records a pull on its partner with
 * the puller's lean, answers a pull on the pulled body by its forces, and
 * refuses props it cannot define.
 *
 * Scenarios:
 *
 * 1. A 63 N pull on a 70 kg pendulum of eigenfrequency 3/s: one second in, the
 *    offset is `0.1 (cosh 3 - 1)` m, the speed `0.3 sinh 3` m/s and the
 *    extrapolated offset `0.1 (e³ - 1)` m; a negative second reads rest.
 * 2. Over instants 0.2 to 2 s and edges 0.05 to 0.15 m, the breaking pull and the
 *    breaking instant are inverses, and the extrapolated centre drawn by the
 *    breaking pull reaches the edge exactly at the instant. A pull of zero
 *    never breaks the base.
 * 3. A breaking pull with a mass, a frequency, an edge or an instant of zero or
 *    less is refused on that axis, with the open range above zero in its unit.
 * 4. A resisting partner shifts its centre of pressure `F h / (M g)`: 1/7 m for
 *    100 N at 1 m on 70 kg at g = 10, null past a 0.1 m edge; standard gravity
 *    when none is given.
 * 5. A 100 N pull over two grip sites from 0.2 to 0.8 s records two 50 N
 *    sustained forces on the partner over that window, along the pull, and the
 *    puller's `balance`-stage lean; a window out of order is refused on `to`, a
 *    pull of 0 on `force`, a vertical direction on `direction`.
 * 6. A performer pulled by 10 N at its sternum from the start resists:
 *    `braced` at one pendulum time; pulled by 2000 N it is drawn: `kuzushi`
 *    where `response` reads the break, and a stated resist is refused on
 *    `outcome`. With no pull it is refused on `outcome`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each closed form, its inputs, the records, the events and each refusal's axis.
 * @evidence contracts/development/testing.md#behavioral-verification Calls each owner member with authored props on a performer's context and reads its result, part or refusal.
 * @evidence contracts/development/testing.md#independent-expectations Expected values are the cosh and sinh closed forms, the logarithmic inverse, static moment balance and the equal share per grip, each computed here by hand.
 */
describe("force", () => {
  test("The force exchange's owner computes the pull, the break and the resistance by the inverted pendulum's closed forms, records a pull on its partner with the puller's lean, answers a pull on the pulled body by its forces, and refuses props it cannot define", async () => {
    // 1. The pendulum's closed form.
    const readDrawn = AutoMovieMotionHumanForce.prepareDrawn({
      mass: 70,
      frequency: 3,
      force: 63,
    });
    const drawn = readDrawn(1);
    assert.ok(nclose(drawn.offset, 0.1 * (Math.cosh(3) - 1), 1e-12) &&
        nclose(drawn.speed, 0.3 * Math.sinh(3), 1e-12) &&
        nclose(drawn.extrapolated, 0.1 * Math.expm1(3), 1e-12), "the pendulum's closed form");
    assert.deepEqual(readDrawn(-1), {
      offset: 0,
      speed: 0,
      extrapolated: 0,
    }, "a negative second reads rest");

    // 2. The breaking pull and its instant.
    const inverse: boolean[] = [];
    for (const seconds of [0.2, 0.5, 1, 2])
      for (const edge of [0.05, 0.1, 0.15]) {
        const force: number = requireMotionValue(AutoMovieMotionHumanForce.breaking({
          mass: 70,
          frequency: 3,
          edge,
          duration: seconds,
        }));
        inverse.push(
          nclose(force, (edge * 70 * 9) / Math.expm1(3 * seconds), 1e-9 * force) &&
            nclose(
              AutoMovieMotionHumanForce.broken({
                mass: 70,
                frequency: 3,
                edge,
                force,
              }),
              seconds,
              1e-12,
            ) &&
            nclose(
              AutoMovieMotionHumanForce.prepareDrawn({
                mass: 70,
                frequency: 3,
                force,
              })(seconds).extrapolated,
              edge,
              1e-12,
            ),
        );
      }
    assert.ok(inverse.every((ok: boolean): boolean => ok) &&
        AutoMovieMotionHumanForce.broken({
          mass: 70,
          frequency: 3,
          edge: 0.1,
          force: 0,
        }) === Number.POSITIVE_INFINITY, "the breaking pull and instant are inverses, and the centre meets the edge");

    // 3. Refusals of the breaking pull.
    const valid: IAutoMovieMotionHumanForce.IBreakingProps = {
      mass: 70,
      frequency: 3,
      edge: 0.1,
      duration: 1,
    };
    const units: Readonly<
      Record<keyof IAutoMovieMotionHumanForce.IBreakingProps, string>
    > = { mass: "kg", frequency: "1/s", edge: "m", duration: "s" };
    for (const axis of ["mass", "frequency", "edge", "duration"] as const)
      for (const value of [0, -1]) {
        const found: ReturnType<typeof readMotionFinding> = readMotionFinding(
          AutoMovieMotionHumanForce.breaking({ ...valid, [axis]: value }),
        );
        assert.ok(found.kind === "parameter" &&
            found.axis === (axis === "duration" ? "seconds" : axis) &&
            found.value === value &&
            JSON.stringify(found.feasible) ===
              JSON.stringify({
                kind: "range",
                minimum: 0,
                maximum: null,
                unit: units[axis],
                open: "minimum",
              }) &&
            found.fix.length > 0, `a breaking pull with ${axis} ${value} is refused on ${axis}`);
      }

    // 4. Resistance.
    function resisted(edge: number, gravity?: number): number | null {
      return AutoMovieMotionHumanForce.resisted({
        mass: 70,
        force: 100,
        height: 1,
        edge,
        ...(gravity === undefined ? {} : { gravity }),
      });
    }
    assert.ok(nclose(resisted(0.2, 10)!, 1 / 7, 1e-12) &&
        resisted(0.1, 10) === null &&
        nclose(
          resisted(0.2)!,
          100 / (70 * AutoMovieEngineGravity.STANDARD),
          1e-12,
        ), "the moment balance's shift");

    // 5. A pull on a partner.
    const body = await humanFixtureBody("m-average");
    const puller: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "tori" },
    );
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(puller, {
        phases: [
          { name: "grip", length: 0.2, fixed: true },
          { name: "pull", length: 0.6, fixed: true },
          { name: "rest", length: 0.2, fixed: true },
        ],
      }));
    const props: IAutoMovieMotionHumanForce.IPull<string> = {
      phases,
      subject: "uke",
      sites: ["sternum", { type: "region", region: "abdomen" }],
      at: { type: "link", link: "rightHand" },
      direction: { x: 0, y: 0, z: -2 },
      force: 100,
      start: "pull",
      end: "rest",
    };
    const pulled: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanForce.pull(puller, props));
    const each: IAutoMovieMotionHumanSustainedForceConstant = {
      type: "constant",
      value: { x: 0, y: 0, z: -50 },
    };
    assert.deepEqual(pulled.forces, [
        {
          kind: "sustained",
          subject: "uke",
          at: "sternum",
          start: phases.time("pull"),
          end: phases.time("rest"),
          force: each,
        },
        {
          kind: "sustained",
          subject: "uke",
          at: { type: "region", region: "abdomen" },
          start: phases.time("pull"),
          end: phases.time("rest"),
          force: each,
        },
      ], "an equal share per grip over the window, along the pull");
    function readPart(
      context: IAutoMovieMotionHumanActionContext,
      clock: IAutoMovieMotionHumanPhases<string>,
      part: IAutoMovieMotionHumanPreparedPart,
    ) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: clock,
        base: AutoMovieMotionHumanBase.entered(context, { phases: clock }),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, context.entry.posture);
    }
    const midpoint = (phases.time("pull") + phases.time("rest")) / 2;
    assert.ok(readPart(puller, phases, pulled)(midpoint).root.z < puller.entry.posture.root.z, "the puller leans into the pull");
    const pullCases: readonly [string, Partial<IAutoMovieMotionHumanForce.IPull<string>>][] = [
      ["to", { start: "rest", end: "pull" }],
      ["force", { force: 0 }],
      ["direction", { direction: { x: 0, y: 1, z: 0 } }],
    ];
    for (const [axis, more] of pullCases) {
      const found: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanForce.pull(puller, { ...props, ...more }),
      );
      assert.ok(found.kind === "parameter" && found.axis === axis, `a pull is refused on ${axis}`);
    }

    // 6. The pulled body's answer.
    function pulledBy(newtons: number): IAutoMovieMotionHumanActionContext {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
      );
      const force: IAutoMovieMotionHumanSustainedForce = {
        kind: "sustained",
        subject: context.subject,
        at: { type: "region", region: "sternum" },
        start: 0,
        end: 3,
        force: { type: "constant", value: { x: 0, y: 0, z: newtons } },
      };
      return {
        ...context,
        forces: (from: number, to: number) =>
          force.start <= to && force.end >= from ? [force] : [],
      };
    }
    const answer: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(puller, {
        phases: [{ name: "answer", length: 2, fixed: true }],
      }));
    // 10 N at the sternum shifts the centre of pressure about 1.5 cm, well
    // inside the heels behind the ankles.
    const light: IAutoMovieMotionHumanActionContext = pulledBy(10);
    const lightRead: IAutoMovieMotionHumanForce.IResponse =
      requireMotionValue(AutoMovieMotionHumanForce.response(light, { start: 0 }));
    const resisting: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanForce.respond(light, {
        phases: answer,
        start: "answer",
        end: "end",
      }));
    assert.ok(lightRead.outcome === "resist" &&
        lightRead.broken === Number.POSITIVE_INFINITY &&
        resisting.events.length === 1 &&
        resisting.events[0]!.name === "braced" &&
        resisting.events[0]!.time === lightRead.braced &&
        readPart(light, answer, resisting)(lightRead.braced).root.z !== light.entry.posture.root.z, "a light pull is resisted, braced at one pendulum time");
    const heavy: IAutoMovieMotionHumanActionContext = pulledBy(2000);
    const heavyRead: IAutoMovieMotionHumanForce.IResponse =
      requireMotionValue(AutoMovieMotionHumanForce.response(heavy, { start: 0 }));
    const drawnPart: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanForce.respond(heavy, {
        phases: answer,
        start: "answer",
        end: "end",
      }));
    const stated: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanForce.respond(heavy, {
        phases: answer,
        start: "answer",
        end: "end",
        outcome: "resist",
      }),
    );
    const none: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanForce.respond(motionActionContext(body, {}), {
        phases: answer,
        start: "answer",
        end: "end",
      }),
    );
    assert.ok(heavyRead.outcome === "drawn" &&
        heavyRead.broken > 0 &&
        heavyRead.broken < answer.end &&
        drawnPart.events[0]!.name === "kuzushi" &&
        drawnPart.events[0]!.time === heavyRead.broken &&
        stated?.axis === "outcome" &&
        none?.axis === "outcome", "a heavy pull draws the body to its break; a stated resist and no pull are refused");
  });
});

/**
 * Pins impulse integration over an action window on the film clock.
 *
 * Scenarios:
 *
 * 1. Include an impulse at the opening and exclude one at the closing.
 * 2. Integrate a constant load of half a second and a linear force.
 * 3. Read world +X as front at yaw 90 and refuse a vertical direction.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the time boundaries and body-relative direction.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public Force owner for both commands.
 * @evidence contracts/development/testing.md#independent-expectations Derives impulse from a rectangle and a triangle in force-time coordinates.
 */
describe("force push window", () => {
  test("Pins impulse integration over an action window on the film clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { subject: "a", yaw: 90 }),
      offset: 8,
    };
    const impulseAt = (time: number, x: number) => ({
      kind: "impulse" as const,
      subject: "a",
      at: "sternum" as const,
      time,
      impulse: { x, y: 0, z: 0 },
    });
    const result = AutoMovieMotionHumanForce.impulse(context, {
      start: 1,
      end: 2,
      pushes: [
        impulseAt(9, 2),
        impulseAt(10, 100),
        {
          kind: "sustained",
          subject: "a",
          at: "sternum",
          start: 8,
          end: 9.5,
          force: { x: 8, y: 0, z: 0 },
        },
        {
          kind: "sustained",
          subject: "a",
          at: "sternum",
          start: 9,
          end: 10,
          force: { type: "rule", read: (t) => ({ x: 0, y: 0, z: 4 * (t - 9) }) },
        },
      ],
    });
    assert.ok(result.success && result.value !== null &&
        vclose(result.value.impulse, { x: 6, y: 0, z: 2 }, 1e-9) &&
        nclose(result.value.velocity.x, 6 / body.massModel.mass, 1e-9) &&
        nclose(result.value.velocity.z, 2 / body.massModel.mass, 1e-9) &&
        result.value.height > 0, "integrated load gives the expected momentum and velocity");
    const read = AutoMovieMotionHumanForce.direction(context, {
      impulse: { x: 2, y: 6, z: 0 },
    });
    assert.ok(read.success && read.value !== null && read.value.toward === "front" &&
        nclose(read.value.angle, 0, 1e-9) && nclose(read.value.size, 2, 1e-9), "world +X is front, and size ignores the vertical component");
    const vertical = AutoMovieMotionHumanForce.direction(context, {
      impulse: { x: 0, y: 6, z: 0 },
    });
    assert.ok(!vertical.success && vertical.errors[0]!.axis === "impulse", "vertical has no floor heading");
  });
});
