import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { BallCourtInstant } from "../BallCourtInstant";
import type { IBallCourtSphere } from "../IBallCourtSphere";
import { aim } from "./aim";
import type { Kind } from "./Kind";
import { PHRASES } from "./PHRASES";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const RADIUS: number = 0.12;
/** The held ball's frame height, metres. */
const HELD: number = 0.9;

function ball(restitution: number | undefined): IBallCourtSphere {
  const prop: IAutoMovieMotionHumanProp = {
    subject: "ball",
    frame: {
      position: { x: 0, y: HELD, z: 0.4 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
    body: {
      mass: 0.6,
      centerOfMass: null,
      ...(restitution === undefined ? {} : { restitution }),
    },
  };
  return {
    reader: { prop, frame: () => prop.frame },
    sphere: { radius: RADIUS, centre: { x: 0, y: 0, z: 0 } },
  };
}

async function context(
  kind: Kind,
  flightDuration?: number,
): Promise<
  IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>
> {
  return motionActionContext<IAutoMovieMotionHumanBallSport.IParams>(
    await BODY,
    { kind, ...(flightDuration === undefined ? {} : { flightDuration }) },
  );
}

/** The downward push of a velocity aim, metres per second. */
function push(
  result: ReturnType<typeof aim>,
): number {
  const aimed: IAutoMovieMotionHumanCustody.IAim<BallCourtInstant> = requireMotionValue(result);
  assert.equal(aimed.type, "velocity");
  assert.equal(aimed.velocity.x, 0);
  assert.equal(aimed.velocity.z, 0);
  return -aimed.velocity.y;
}

describe("aim", () => {
  // A quarter turn about +Z lowers a centre offset along -X by 4 cm.
  function rotated(height: number): IBallCourtSphere {
    const base: IBallCourtSphere = ball(0.8);
    return {
      reader: {
        ...base.reader,
        frame: (): IAutoMovieRigidTransform => ({
          position: { x: 0, y: height, z: 0.4 },
          rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
        }),
      },
      sphere: { radius: RADIUS, centre: { x: -0.04, y: 0, z: 0 } },
    };
  }

  test("returns the displayed collider centre to its held height", async (): Promise<void> => {
    const speed: number = push(aim(
      await context("dribbleRelease"), rotated(HELD), "dribbleRelease", PHRASES.dribbleRelease, undefined,
    ));
    const g: number = AutoMovieEngineGravity.STANDARD;
    const drop: number = HELD - 0.04 - RADIUS;
    const rebound: number = (0.8 ** 2 * (speed ** 2 + 2 * g * drop)) / (2 * g);
    assert.ok(Math.abs(rebound - drop) < 1e-9, `rebound ${rebound} m, drop ${drop} m`);
  });

  test("refuses a displayed ball penetrating the floor at entry", async (): Promise<void> => {
    const opening: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams> =
      motionActionContext<IAutoMovieMotionHumanBallSport.IParams>(await BODY, { kind: "dribbleRelease" }, { offset: 2 });
    const result: ReturnType<typeof aim> =
      aim(opening, rotated(RADIUS + 0.02), "dribbleRelease", PHRASES.dribbleRelease, undefined);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.axis, "prop");
    assert.equal(finding.value, "ball");
    assert.equal(finding.location?.filmTime, 2);
    assert.ok(Math.abs(finding.location!.point!.y - (RADIUS - 0.02)) < 1e-9);
  });

  test("pushes a dribble so the rebound returns to the held centre", async () => {
    const g: number = AutoMovieEngineGravity.STANDARD;
    const drop: number = HELD - RADIUS;
    for (const e of [0.6, 0.8, 0.9]) {
      const v: number = push(
        aim(
          await context("dribbleRelease"),
          ball(e),
          "dribbleRelease",
          PHRASES.dribbleRelease,
          undefined,
        ),
      );
      // Energy at the floor e² (v² + 2 g d) carries the ball back up d.
      const rebound: number = (e ** 2 * (v ** 2 + 2 * g * drop)) / (2 * g);
      assert.ok(Math.abs(rebound - drop) < 1e-9, `e ${e}`);
    }
  });

  test("falls back to the provisional push without an admissible restitution", async () => {
    const c: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams> =
      await context("dribbleRelease");
    const arm: number = c.body.measure.upperArm + c.body.measure.forearm;
    const expected: number =
      1.3 * Math.sqrt(AutoMovieEngineGravity.STANDARD * arm);
    for (const e of [undefined, 0, 1, 1.2]) {
      const v: number = push(
        aim(c, ball(e), "dribbleRelease", PHRASES.dribbleRelease, undefined),
      );
      assert.ok(Math.abs(v - expected) < 1e-12, `e ${e}`);
    }
  });

  test("drops an aimed kind with no target into the dribble push", async () => {
    const c: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams> =
      await context("chestPass");
    const pass: number = push(
      aim(c, ball(0.8), "chestPass", PHRASES.chestPass, undefined),
    );
    const dribble: number = push(
      aim(c, ball(0.8), "dribbleRelease", PHRASES.dribbleRelease, undefined),
    );
    assert.equal(pass, dribble);
  });

  test("passes the target exactly at the phrase's or the authored flight time", async () => {
    const target: IAutoMovieVector3 = { x: 1, y: 2.5, z: 4 };
    for (const [kind, lift] of [
      ["chestPass", 0],
      ["setShot", 0],
      ["handballThrow", 0],
      ["bouncePass", RADIUS],
    ] as const)
      for (const authored of [undefined, 0.5]) {
        const aimed: IAutoMovieMotionHumanCustody.IAim<BallCourtInstant> = requireMotionValue(aim(
          await context(kind, authored),
          ball(0.8),
          kind,
          PHRASES[kind],
          target,
        ));
        assert.equal(aimed.type, "target");
        if (aimed.type !== "target") continue;
        assert.deepEqual(aimed.target, {
          type: "world",
          transform: {
            position: { ...target, y: target.y + lift },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        });
        assert.equal(aimed.duration, authored ?? PHRASES[kind].flight);
        assert.equal(aimed.tolerance, 0);
      }
  });
});
