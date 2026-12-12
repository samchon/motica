import { AutoMovieArchetypeDoor } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObjectRigidPlacement,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../../index";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { humanTravelLeafOpenDoor } from "./humanTravelLeafOpenDoor";
import { requireMotionValue } from "../test/motions/requireMotionValue";

// The archetypes' stock plate door with its hinge at the origin; the leaf starts turning at FROM seconds.
const FROM: number = 0.65;
const DOOR = requireArchetypeFixture(AutoMovieArchetypeDoor.create(
  { kind: "hinged", hinge: "right", hardware: "plate" },
  3331921857904601,
));
const HINGE = DOOR.affordance("hinge");
const HANDLE = DOOR.affordance("pull");
const MOBILE = new Set([...HINGE.parts!, ...(HANDLE.parts ?? [])]);
const SHAPES = DOOR.shapes().filter((shape) => MOBILE.has(shape.id));
const PIVOT: IAutoMovieVector3 = { ...HINGE.frame.translation, y: 0 };
const YAW = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

/** The door turned `angle` degrees open about its hinge. */
function placement(
  angle: number,
  fixed?: true,
): IAutoMovieMotionHumanObjectRigidPlacement {
  const rotation: IAutoMovieQuaternion = YAW(180 + angle);
  return {
    type: "rigid",
    position: AutoMovieEngineVector3.scale(
      AutoMovieEngineQuaternion.rotateVector(rotation, PIVOT),
      -1,
    ),
    rotation,
    ...(fixed ? { fixed } : {}),
  };
}
const CLOSED: IAutoMovieMotionHumanObjectRigidPlacement = placement(0);
const PULL: IAutoMovieVector3 = AutoMovieEngineVector3.add(
  CLOSED.position,
  AutoMovieEngineQuaternion.rotateVector(
    CLOSED.rotation,
    HANDLE.frame.translation,
  ),
);

/**
 * The worst distance of the right wrist from its grip at FROM carried rigidly
 * with the leaf along the minimum-jerk swing, sampled at `fps`.
 */
function carriedGripError(
  wrist: (time: number) => IAutoMovieVector3,
  swing: { degrees: number; to: number },
  fps: number,
): number {
  const first: IAutoMovieVector3 = wrist(FROM);
  const samples: number = Math.round((swing.to - FROM) * fps);
  let worst: number = 0;
  for (let i: number = samples; i >= 0; --i) {
    const u: number = i / samples;
    const angle: number = ((swing.degrees * Math.PI) / 180) * share(u);
    const carried: IAutoMovieVector3 = {
      x: first.x * Math.cos(angle) + first.z * Math.sin(angle),
      y: first.y,
      z: first.z * Math.cos(angle) - first.x * Math.sin(angle),
    };
    worst = Math.max(
      worst,
      AutoMovieEngineVector3.distance(
        wrist(FROM + u * (swing.to - FROM)),
        carried,
      ),
    );
  }
  return worst;
}

/**
 * Plays the door template for an m-average opener 0.31 m past the pull and
 * 0.38 m out, on a door that swings open `degrees` from FROM to `to` or stands
 * parked; `reads` names the door as a prop the act reads.
 */
async function film(
  seed: string,
  duration: number,
  swing?: { degrees: number; to: number },
  reads?: true,
): Promise<AutoMovieMotionHumanPerformance> {
  return new AutoMovieMotionHumanPerformance({
    seed,
    props: [
      swing === undefined
        ? AutoMovieMotionHumanObject.prop(
            "door",
            { affordances: [HANDLE], shapes: () => SHAPES },
            CLOSED,
          )
        : AutoMovieMotionHumanObject.prop(
            "door",
            { affordances: [HANDLE], shapes: () => SHAPES },
            placement(0, true),
            (time: number) =>
              placement(
                swing.degrees * share((time - FROM) / (swing.to - FROM)),
                true,
              ),
          ),
    ],
    performers: [
      {
        subject: "opener",
        body: await BODY,
        at: { x: PULL.x + 0.31, y: 0, z: -0.38 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition: AutoMovieMotionHumanChain.subject("opener").play({
      name: "openDoor",
      template: humanTravelLeafOpenDoor,
      params: { door: "door", handle: "pull", duration },
      anchor: "open",
      ...(reads ? { reads: ["door"] } : {}),
    }).node,
  });
}

describe("humanTravelLeafOpenDoor on the stock plate door", () => {
  test("grips the plate handle before the leaf turns and holds it through a short swing", async () => {
    const swing = { degrees: 9, to: 6.65 };
    const opened = await film("hillside-door", swing.to + 0.2, swing, true);
    assert.ok(requireMotionValue(opened.time({ of: "open", event: "gripClosed" })) < FROM);
    const bones = opened.bones("opener");
    const wrist = (time: number): IAutoMovieVector3 =>
      bones(time)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    assert.ok(AutoMovieEngineVector3.distance(wrist(FROM), PULL) < 0.1);
    const worst: number = carriedGripError(wrist, swing, 60);
    assert.ok(worst < 0.005, `worst ${worst * 1000} mm`);
  });

  test("walks round a quarter-turn leaf, keeping its place relative to the leaf", async () => {
    const swing = { degrees: 90, to: 6.65 };
    const end: number = swing.to + 0.2;
    const bones = (await film("travel-leaf", end, swing)).bones("opener");
    const pelvis = (time: number): IAutoMovieVector3 =>
      bones(time)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const heading = (time: number): number => {
      const frame = bones(time);
      const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        frame[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition,
        frame[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition,
      );
      return (Math.atan2(-across.z, across.x) * 180) / Math.PI;
    };
    const start: IAutoMovieVector3 = pelvis(0);
    const last: IAutoMovieVector3 = pelvis(end);
    const turn: number =
      ((((heading(end) - heading(0)) % 360) + 540) % 360) - 180;
    // A quarter turn about the hinge at the origin maps (x, z) to (z, -x).
    assert.ok(Math.hypot(last.x - start.z, last.z + start.x) < 0.01);
    assert.ok(Math.abs(turn - 90) < 1, `turned ${turn} degrees`);
    const worst: number = carriedGripError(
      (time: number) =>
        bones(time)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      swing,
      24,
    );
    assert.ok(worst < 0.005, `worst ${worst * 1000} mm`);
  });

  test("refuses a leaf swung faster than the walk follows on its handle with the largest swing followed", async () => {
    const swing = { degrees: 90, to: FROM + 1 };
    const performance = await film("travel-leaf", swing.to + 0.2, swing);
    const refused = performance.errors[0];
    assert.ok(refused);
    assert.deepEqual(
      [refused.kind, refused.axis, refused.feasible?.kind],
      ["reach", "handle", "range"],
    );
    assert.ok(
      refused.feasible?.kind === "range" && refused.feasible.maximum !== null,
    );
    assert.ok(refused.feasible.maximum > 0 && refused.feasible.maximum < 90);
  });

  test("holds a parked door's handle without carrying the door", async () => {
    const duration: number = 2;
    const held = await film("parked-door", duration);
    const closed: number = requireMotionValue(held.time({ of: "open", event: "gripClosed" }));
    assert.ok(closed > 0 && closed < duration);
    const wrist: IAutoMovieVector3 = held.bones("opener")(duration)[
      AutoMovieEngineBoneIndex.rightHand
    ]!.worldPosition;
    assert.ok(AutoMovieEngineVector3.distance(wrist, PULL) < 0.1);
    const door = held.prop("door");
    for (let i: number = 0; i <= (duration + 0.5) * 24; ++i) {
      const frame = door(i / 24);
      const dot: number =
        frame.rotation.x * CLOSED.rotation.x +
        frame.rotation.y * CLOSED.rotation.y +
        frame.rotation.z * CLOSED.rotation.z +
        frame.rotation.w * CLOSED.rotation.w;
      assert.ok(
        AutoMovieEngineVector3.distance(frame.position, CLOSED.position) <=
          1e-12,
        `${i}/24 s`,
      );
      assert.ok(Math.abs(Math.abs(dot) - 1) <= 1e-12, `${i}/24 s`);
    }
  });
});
