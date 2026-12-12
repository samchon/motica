import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPunch,
  IAutoMovieMotionTargetPerson,
} from "@automovie/interface";

import { AutoMovieMotionHumanStrike } from "../../striking/AutoMovieMotionHumanStrike";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { STRIKING_DISCIPLINE } from "./STRIKING_DISCIPLINE";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

/**
 * A straight punch from `a` at `b`'s face, `b` standing 0.75 m ahead and
 * facing back, prepared in the striking discipline at a skill and a seed.
 */
function jab(
  body: IAutoMovieMotionHumanBody,
  props: {
    seed: string;
    skill?: number;
    distance?: number;
    accuracy?: IAutoMovieMotionHumanPunch.IParams["accuracy"];
    tangent?: IAutoMovieHumanoidSurfaces.ITangent;
    manner?: IAutoMovieMotionHumanPunch.IManner;
  },
): IAutoMovieMotionHumanPrepared {
  const at: IAutoMovieMotionTargetPerson = {
    kind: "person",
    subject: "b",
    region: "face",
    ...(props.tangent === undefined ? {} : { tangent: props.tangent }),
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPunch.IParams> =
    motionActionContext<IAutoMovieMotionHumanPunch.IParams>(
      body,
      {
        technique: "straight",
        at,
        ...(props.accuracy === undefined ? {} : { accuracy: props.accuracy }),
        ...(props.manner === undefined ? {} : { manner: props.manner }),
      },
      {
        seed: props.seed,
        partners: [
          {
            subject: "b",
            body,
            plan: syntheticHumanPlan({
              duration: 2,
              posture: prepareStandPosture(body)(
                { x: 0, y: 0, z: props.distance ?? 0.75 },
                180,
              ),
            }),
          },
        ],
      },
    );
  return requireMotionValue(AutoMovieMotionHumanStrike.punch({
    ...context,
    discipline: STRIKING_DISCIPLINE,
    ...(props.skill === undefined
      ? {}
      : { skill: motionActionContext.skill(props.skill, props.seed) }),
  }));
}

/** A variation the punch reports, by key. */
function reported(prepared: IAutoMovieMotionHumanPrepared, key: string): number | undefined {
  return prepared.variations.find((use) => use.key === key)?.value;
}

describe("prepareHumanStrikePunch", () => {
  test("an authored miss prepares even when the performer is beyond arm reach", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const distance of [0.75, 2.5]) {
      const motion: IAutoMovieMotionHumanPrepared = jab(body, {
        seed: "staged-miss",
        accuracy: "miss",
        distance,
      });
      const passed = motion.events.find((event) => event.name === "passed");
      assert.ok(passed !== undefined && passed.time > 0 && passed.time < motion.end);
      assert.equal(motion.events.some((event) => event.name === "contact"), false);
      assert.deepEqual(motion.weapons, []);
    }
  });

  test("lays the manner's spread around the target's own point and replays it on the same seed", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const radius: number = body.surfaces.regions.face.radius ?? 0;
    const manner: IAutoMovieMotionHumanPunch.IManner = { variation: 1 };

    // No manner and no laid point: the region's own point.
    assert.equal(jab(body, { seed: "aim" }).aimed, undefined);

    // The spread: within the region's radius, replayed by its seed.
    const spread: IAutoMovieHumanoidSurfaces.ITangent = jab(body, { seed: "aim", manner }).aimed!;
    assert.deepEqual(jab(body, { seed: "aim", manner }).aimed, spread);
    const moved: number = Math.hypot(spread.up, spread.out);
    assert.ok(moved > 0, "the spread left the aimed point in place");
    assert.ok(moved <= radius + 1e-9, `moved ${moved} m past the face's radius ${radius} m`);
    assert.notDeepEqual(jab(body, { seed: "other", manner }).aimed, spread);

    // An authored laid point is the aim, and the spread is laid around it.
    const tangent: IAutoMovieHumanoidSurfaces.ITangent = { up: 0.01, out: -0.02 };
    assert.deepEqual(jab(body, { seed: "aim", tangent }).aimed, tangent);
    assert.deepEqual(jab(body, { seed: "aim", tangent, manner }).aimed, {
      up: tangent.up + spread.up,
      out: tangent.out + spread.out,
    });
  });

  test("weighs the guard drop at full depth for a novice and none for an elite", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const seeds: string[] = Array.from({ length: 10 }, (_, i) => `drop/${i}`);
    const novice: number[] = seeds.map(
      (seed) => reported(jab(body, { seed, skill: 0 }), "guard.drop.weight")!,
    );
    const elite: number[] = seeds.map(
      (seed) => reported(jab(body, { seed, skill: 1 }), "guard.drop.weight")!,
    );
    // The discipline's chance: 60 % of a novice's punches, 5 % of an elite's.
    assert.ok(nclose(reported(jab(body, { seed: "drop/0", skill: 0 }), "guard.drop.chance")!, 0.6, 1e-12));
    assert.ok(nclose(reported(jab(body, { seed: "drop/0", skill: 1 }), "guard.drop.chance")!, 0.05, 1e-12));
    // A drawn drop lies at full depth for a novice; one that is not drawn
    // leaves none. An elite's drop has no depth, drawn or not.
    assert.ok(novice.every((weight) => weight === 0 || weight === 1), `${novice}`);
    assert.ok(novice.includes(1), `no novice punch over ${seeds.length} seeds dropped its guard`);
    assert.deepEqual(elite, seeds.map(() => 0));
    // Each seed replays its draw.
    assert.equal(reported(jab(body, { seed: seeds[0]!, skill: 0 }), "guard.drop.weight"), novice[0]);
  });
});
