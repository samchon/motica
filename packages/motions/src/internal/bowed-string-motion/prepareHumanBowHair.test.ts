import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBowHair } from "./prepareHumanBowHair";

import type { AutoMovieMotionHumanInstrumentStroke } from "../../authoring/AutoMovieMotionHumanInstrumentStroke";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { testAffordance } from "../test/motions/testAffordance";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const IDENTITY: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

/** The bowed string's frame: a 0.33 m bar along +X. */
const STRING: IAutoMovieVector3 = { x: 0.3, y: 1.2, z: 0.5 };

/** A prop whose sites are its affordances, each normal along the site's +Y. */
function prop(subject: string, affordances: readonly IAutoMovieAffordance[], position: IAutoMovieVector3): IAutoMovieMotionHumanProp {
  const points: Record<string, IAutoMovieMotionHumanProp.IPointsEntry> = {};
  for (const { id, frame } of affordances) points[id] = { point: frame.translation, normal: { x: 0, y: 1, z: 0 } };
  return { subject, frame: { ...IDENTITY, position }, points, affordances };
}

/** A 0.7 m bow hair from frog to tip along +Z, at the origin, beside a violin string. */
async function stage(
  bow: readonly IAutoMovieAffordance[] = [
    testAffordance("hairFrog", "handle", { x: 0, y: 0, z: 0 }),
    testAffordance("hairTip", "surface", { x: 0, y: 0, z: 0.7 }),
  ],
  length: number = 0.33,
): Promise<IAutoMovieMotionHumanActionContext> {
  return motionActionContext(await humanFixtureBody("m-average"), {}, {
    props: [
      prop("bow", bow, IDENTITY.position),
      prop("violin", [testAffordance("a", "bar", { x: 0, y: 0, z: 0 }, undefined, { length })], STRING),
    ],
  });
}

const HAIR: AutoMovieMotionHumanInstrumentStroke.IBowHair = {
  bow: "bow",
  string: { type: "site", entity: "violin", site: "a" },
  tilt: 0,
  sounding: 0.25,
  travel: [0.1, 0.9],
  clearance: 0.02,
};

function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return AutoMovieEngineVector3.distance(a, b) < 1e-9;
}

test("draws the hair across the sounding point from the travel's start to its end, lifted clear on either side", async () => {
  const plan: AutoMovieMotionHumanInstrumentStroke.IBowHairPlan = requireMotionValue(prepareHumanBowHair(await stage(), HAIR));
  // A quarter of the string's length off its centre; the hair runs along +Z
  // from 0.1 to 0.9 of its 0.7 m behind the point.
  const opening: IAutoMovieVector3 = { x: 0.0825, y: 0, z: -0.07 };
  const finish: IAutoMovieVector3 = { x: 0.0825, y: 0, z: -0.63 };
  assert.ok(near(plan.contact.transform.position, opening));
  assert.ok(near(plan.ready.transform.position, { ...opening, y: 0.02 }));
  assert.deepEqual(plan.contact.of, HAIR.string);
  assert.equal(plan.path.points.length, 3);
  const [first, second, third] = plan.path.points;
  assert.ok(near(first!, opening) && near(second!, finish) && near(third!, { ...finish, y: 0.02 }));
  // The frog at the origin travels to the raised opening on the string.
  assert.ok(Math.abs(plan.approach - AutoMovieEngineVector3.length(AutoMovieEngineVector3.add(STRING, { ...opening, y: 0.02 }))) < 1e-9);
});

test("tilts the hair about the string's axis", async () => {
  const plan: AutoMovieMotionHumanInstrumentStroke.IBowHairPlan = requireMotionValue(prepareHumanBowHair(await stage(), { ...HAIR, tilt: 30 }));
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(30);
  assert.ok(AutoMovieEngineQuaternion.angle(plan.contact.transform.rotation, turn) < 1e-9);
  // The hair axis turns from +Z towards -Y, so the opening 0.07 m behind the point rises.
  assert.ok(near(plan.contact.transform.position, { x: 0.0825, y: 0.035, z: -0.07 * Math.cos(Math.PI / 6) }));
});

test("refuses a bow without both hair ends, an unmeasured string, or bounds the stroke cannot meet", async () => {
  const context: IAutoMovieMotionHumanActionContext = await stage();
  const tipless: IAutoMovieMotionHumanActionContext = await stage([testAffordance("hairFrog", "handle", { x: 0, y: 0, z: 0 })]);
  assert.equal(prepareHumanBowHair(tipless, HAIR).success, false);
  const unmeasured: IAutoMovieMotionHumanActionContext = await stage(undefined, 0);
  assert.equal(readMotionFinding(prepareHumanBowHair(unmeasured, HAIR)).axis, "string.length");
  for (const [change, axis] of [
    [{ sounding: 0.6 }, "sounding"],
    [{ travel: [-0.1, 0.9] }, "travel.from"],
    [{ travel: [0.1, 1.1] }, "travel.to"],
    [{ travel: [0.5, 0.5] }, "travel"],
    [{ clearance: 0 }, "clearance"],
  ] as const)
    assert.equal(readMotionFinding(prepareHumanBowHair(context, { ...HAIR, ...change })).axis, axis);
});
