import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieBody,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { stockCourtBall } from "../test/motions/stockCourtBall";
import type { IBallCourtSphere } from "./IBallCourtSphere";
import { ballCourtSphere } from "./ballCourtSphere";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
/** A collider centre off the prop origin, metres. */
const CENTRE: IAutoMovieVector3 = { x: 0, y: 0.02, z: -0.01 };
const RADIUS: number = 0.12;

/** The stock ball with one sphere collider at {@link CENTRE} and a given body. */
function ball(
  body: IAutoMovieBody,
  shape: IAutoMoviePhysicalShape = {
    id: "ball",
    material: "rubber",
    kind: "sphere",
    radius: RADIUS,
    transform: { position: CENTRE, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  },
): IAutoMovieMotionHumanProp {
  return { ...stockCourtBall(), shapes: [shape], body };
}

async function context(
  prop: IAutoMovieMotionHumanProp,
  held: AutoMovieHumanSide,
): Promise<IAutoMovieMotionHumanActionContext> {
  return motionActionContext(
    await BODY,
    {},
    { props: [prop], holds: { [held]: prop.subject } },
  );
}

describe("ballCourtSphere", () => {
  test("reports a missing ball at the authored opening", async (): Promise<void> => {
    const result: ReturnType<typeof ballCourtSphere> = ballCourtSphere(
      motionActionContext(await BODY, {}, { offset: 3 }), "absent", ["left"],
    );
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "prop", "absent"]);
    assert.equal(finding.location?.filmTime, 3);
    assert.deepEqual(finding.feasible, { kind: "alternatives", values: [] });
  });

  test("publishes the held collider's radius and centre", async (): Promise<void> => {
    const prop: IAutoMovieMotionHumanProp = ball({
      mass: 0.6,
      centerOfMass: null,
      friction: 0.5,
    });
    const admitted: IBallCourtSphere = requireMotionValue(ballCourtSphere(
      await context(prop, "right"),
      prop.subject,
      ["right"],
    ));
    assert.equal(admitted.reader.prop.subject, prop.subject);
    assert.deepEqual(admitted.sphere, { radius: RADIUS, centre: CENTRE });
  });

  test("drops tangential loss only for a restitution without friction", async (): Promise<void> => {
    for (const [body, frictionless] of [
      [{ mass: 0.6, centerOfMass: null, restitution: 0.8 }, true],
      [{ mass: 0.6, centerOfMass: null, restitution: 0.8, friction: 0.5 }, false],
      [
        {
          mass: 0.6,
          centerOfMass: null,
          restitution: 0.8,
          friction: 0.5,
          kineticFriction: 0.4,
        },
        false,
      ],
      [{ mass: 0.6, centerOfMass: null }, false],
    ] as const satisfies readonly (readonly [IAutoMovieBody, boolean])[]) {
      const prop: IAutoMovieMotionHumanProp = ball(body);
      const { sphere }: IBallCourtSphere = requireMotionValue(ballCourtSphere(
        await context(prop, "left"),
        prop.subject,
        ["left", "right"],
      ));
      assert.equal(sphere.tangentialFriction, frictionless ? 0 : undefined);
    }
  });

  test("refuses a ball no releasing hand holds", async (): Promise<void> => {
    const prop: IAutoMovieMotionHumanProp = ball({
      mass: 0.6,
      centerOfMass: null,
    });
    const c: IAutoMovieMotionHumanActionContext = await context(prop, "right");
    const declined: ReturnType<typeof ballCourtSphere> = ballCourtSphere(c, prop.subject, ["left"]);
    assert.equal(declined.value, null);
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
    assert.equal(refusal.kind, "affordance");
    assert.equal(refusal.axis, "prop");
    assert.equal(refusal.value, prop.subject);
    assert.match(refusal.reason, /already held by a releasing hand/u);
  });

  test("refuses a held prop that is fixed or not one sphere", async (): Promise<void> => {
    const body: IAutoMovieBody = { mass: 0.6, centerOfMass: null };
    for (const prop of [
      { ...ball(body), fixed: true },
      ball(body, {
        id: "ball",
        material: "rubber",
        kind: "box",
        halfExtents: { x: RADIUS, y: RADIUS, z: RADIUS },
        transform: { position: CENTRE, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      }),
    ] satisfies IAutoMovieMotionHumanProp[]) {
      const c: IAutoMovieMotionHumanActionContext = await context(prop, "right");
      const declined: ReturnType<typeof ballCourtSphere> = ballCourtSphere(c, prop.subject, ["right"]);
    assert.equal(declined.value, null);
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
      assert.equal(refusal.kind, "affordance");
      assert.equal(refusal.axis, "prop");
      assert.match(refusal.reason, /one portable spherical prop/u);
    }
  });
});
