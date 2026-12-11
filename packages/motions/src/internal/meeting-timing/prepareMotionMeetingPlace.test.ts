import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionMeeting,
  IAutoMovieVector3,
} from "@automovie/interface";


import { UP } from "../reference-frames/UP";
import { ZERO } from "../reference-frames/ZERO";
import { prepareMotionMeetingPlace } from "./prepareMotionMeetingPlace";
import { requireMotionValue } from "../test/motions/requireMotionValue";


/** `v` turned `yaw` degrees about the world's up. */
function yawed(v: IAutoMovieVector3, yaw: number): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle(UP)(yaw),
    v,
  );
}

/** Assert two points agree to well below a micrometre. */
function close(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < 1e-12,
    `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`,
  );
}

/** A high five framed at (1, 0, -2) turned `yaw` degrees, with one palm contact. */
function meeting(
  yaw: number,
  solid: boolean,
  normals?: IAutoMovieMotionMeeting["normals"],
): IAutoMovieMotionMeeting {
  return {
    kind: "highFive",
    frame: { origin: { x: 1, y: 0, z: -2 }, yaw },
    contacts: { palms: { x: 0.1, y: 1.6, z: 0.3 } },
    ...(normals === undefined ? {} : { normals }),
    instants: { ready: 1, stroke: 1.2, relax: 1.4 },
    roles: [
      { name: "a", subject: "ana" },
      { name: "b", subject: "bo" },
    ],
    solid,
  };
}

type PlaceReader = (
  posture: Pick<IAutoMovieMotionHumanPosture, "root" | "yaw">,
) => IAutoMovieMotionHumanTarget.IPlace;

describe("prepareMotionMeetingPlace", () => {
  test("places the contact at the meeting frame's turned and moved local point", () => {
    for (const yaw of [0, 40, -90, 180]) {
      const place: IAutoMovieMotionHumanTarget.IPlace = requireMotionValue(prepareMotionMeetingPlace(
        meeting(yaw, true),
        "palms",
      ))({ root: { x: 5, y: 0, z: 5 }, yaw: 0 });
      const local: IAutoMovieVector3 = yawed({ x: 0.1, y: 1.6, z: 0.3 }, yaw);
      close(place.point, { x: 1 + local.x, y: local.y, z: -2 + local.z });
      assert.equal(place.solid, true);
    }
  });

  test("faces the contact back at the performer along the floor", () => {
    const place: PlaceReader = requireMotionValue(prepareMotionMeetingPlace(meeting(0, false), "palms"));
    const point: IAutoMovieVector3 = place({ root: ZERO, yaw: 0 }).point;
    const roots: IAutoMovieVector3[] = [
      { x: 4, y: 0.3, z: -2 },
      { x: -3, y: 0, z: 1 },
    ];
    for (const root of roots) {
      const read: IAutoMovieMotionHumanTarget.IPlace = place({ root, yaw: 0 });
      const back: IAutoMovieVector3 = { x: root.x - point.x, y: 0, z: root.z - point.z };
      const length: number = Math.hypot(back.x, back.z);
      close(read.normal, { x: back.x / length, y: 0, z: back.z / length });
      assert.equal(read.solid, false);
    }
  });

  test("faces a performer standing on the point straight behind its own heading", () => {
    const place: PlaceReader = requireMotionValue(prepareMotionMeetingPlace(meeting(30, true), "palms"));
    const point: IAutoMovieVector3 = place({ root: ZERO, yaw: 0 }).point;
    for (const yaw of [0, 75, -150])
      close(
        place({ root: { x: point.x, y: 0, z: point.z }, yaw }).normal,
        yawed({ x: 0, y: 0, z: -1 }, yaw),
      );
  });

  test("keeps a declared contact normal, turned with the frame, whatever the performer", () => {
    const place: PlaceReader = requireMotionValue(prepareMotionMeetingPlace(
      meeting(90, true, { palms: { x: 0, y: 0, z: 1 } }),
      "palms",
    ));
    const expected: IAutoMovieVector3 = yawed({ x: 0, y: 0, z: 1 }, 90);
    close(place({ root: { x: 9, y: 0, z: 9 }, yaw: 0 }).normal, expected);
    close(place({ root: { x: -9, y: 0, z: 2 }, yaw: 120 }).normal, expected);
  });

  test("refuses an absent contact before playback and lists the available contacts", (): void => {
    const result: ReturnType<typeof prepareMotionMeetingPlace> = prepareMotionMeetingPlace(
      meeting(0, true), "fists",
    );
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]!.axis, "contact");
    assert.equal(result.errors[0]!.value, "fists");
    assert.deepEqual(result.errors[0]!.feasible, { kind: "alternatives", values: ["palms"] });
  });
});
