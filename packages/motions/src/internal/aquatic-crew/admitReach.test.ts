import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionHumanBody,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { admitReach } from "./admitReach";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 } as const;

function frameAt(
  overrides: Partial<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = {},
): IAutoMovieMotionHumanAquaticCrew.IStationFrame {
  const seat: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0.35, z: 0 },
    rotation: IDENTITY,
  };
  const blade = {
    frame: { position: { x: 0, y: 0.1, z: 0 }, rotation: IDENTITY },
    inWater: false,
  };
  return {
    seat,
    seatPoint: seat.position,
    leftFoot: { position: { x: 0.1, y: 0.25, z: 0.55 }, rotation: IDENTITY },
    rightFoot: { position: { x: -0.1, y: 0.25, z: 0.55 }, rotation: IDENTITY },
    leftGrip: { position: { x: 0.18, y: 0.85, z: 0.35 }, rotation: IDENTITY },
    rightGrip: { position: { x: -0.18, y: 0.85, z: 0.35 }, rotation: IDENTITY },
    leftBlade: blade,
    rightBlade: blade,
    ...overrides,
  };
}

describe("admitReach", () => {
  test("admits foot and grip frames inside the seated body's reach band", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const station: IAutoMovieMotionHumanAquaticCrew.IStation = {
      performer: "bow",
      body,
      seat: "bowSeat",
      leftFoot: "bowFootL",
      rightFoot: "bowFootR",
      leftGrip: "bowGripL",
      rightGrip: "bowGripR",
      leftBlade: "bowBladeL",
      rightBlade: "bowBladeR",
    };
    const catchFrame = frameAt();
    const finishFrame = frameAt({
      leftGrip: { position: { x: 0.18, y: 0.85, z: 0.15 }, rotation: IDENTITY },
      rightGrip: { position: { x: -0.18, y: 0.85, z: 0.15 }, rotation: IDENTITY },
    });
    assert.deepEqual(admitReach(station, catchFrame, finishFrame), []);
  });

  test("refuses an unreachable foot at catch and an unreachable grip at extraction, naming the site", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const station: IAutoMovieMotionHumanAquaticCrew.IStation = {
      performer: "stroke",
      body,
      seat: "sSeat",
      leftFoot: "sFootL",
      rightFoot: "sFootR",
      leftGrip: "sGripL",
      rightGrip: "sGripR",
      leftBlade: "sBladeL",
      rightBlade: "sBladeR",
    };
    const failures = admitReach(
      station,
      frameAt({
        leftFoot: { position: { x: 0.1, y: 0.25, z: 3.0 }, rotation: IDENTITY },
      }),
      frameAt({
        rightGrip: { position: { x: -0.18, y: 0.85, z: 2.5 }, rotation: IDENTITY },
      }),
      2,
      3,
    );
    assert.deepEqual(failures.map((error) => error.value), ["sFootL", "sGripR"]);
    assert.deepEqual(failures.map((error) => error.location?.filmTime), [2, 3]);
    assert.ok(failures[0]?.reason.includes("the catch"));
    assert.ok(failures[1]?.reason.includes("extraction"));
    assert.ok(failures.every((error) =>
      error.kind === "reach" && error.performer === "stroke" && error.axis === "hull.site",
    ));
  });
});
