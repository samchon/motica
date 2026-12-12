import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanObject } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { ISupportInterval } from "../locomotion/ISupportInterval";
import type { ISupportPlanKey } from "../support-contacts/ISupportPlanKey";
import { supportPlan } from "../locomotion/supportPlan";
import type { ISupportContactPlaced } from "../support-contacts/ISupportContactPlaced";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { prepareDisplayHumanPosture } from "../body-kinematics/prepareDisplayHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareSupportStationInterval } from "./prepareSupportStationInterval";

/** An impossible span between two fixed grips must not erase an earlier hold. */
test("retains a completed hold before the first bad station sample", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams> =
    motionActionContext(body, { stances: [] }, { offset: 4 });
  const opening: IAutoMovieMotionHumanPosture = context.entry.posture;
  const contacts: ISupportContactPlaced[] = (["leftHand", "rightHand"] as const).map(
    (part: "leftHand" | "rightHand", index: number): ISupportContactPlaced => ({
      part, kind: "grip", target: { kind: "prop", subject: "line", point: part },
      placed: 0, identity: index, limb: index,
    }),
  );
  const held: ISupportPlanKey = {
    time: 0, name: "entry", posture: opening, contacts: [], legs: [],
    place: (): null => null,
  };
  const both: ISupportPlanKey = {
    ...held, time: 0.5, name: "station", contacts,
    place: (contact: ISupportContactPlaced): IAutoMovieVector3 =>
      ({ x: contact.identity === 0 ? -4 : 4, y: 1, z: 0 }),
  };
  const closing: ISupportPlanKey = {
    ...both, time: 1, name: "exit", posture: { ...opening, yaw: 10 },
  };
  const planned: ReturnType<typeof supportPlan> = supportPlan(
    context, [held, both, closing], closing.time, opening, { fixedStation: (): boolean => true },
  );
  assert.equal(planned.success, false);
  const finding: IAutoMovieMotionError = readMotionFinding(planned);
  assert.deepEqual([finding.kind, finding.axis], ["reach", "stances"]);
  assert.ok(finding.location);
  assert.ok(Math.abs(finding.location.filmTime! - (4.5 + 1 / 60)) < 1e-9);
  assert.ok(finding.location.point);
  assert.ok(Number.isFinite(finding.location.point.x));
  assert.ok(Number.isFinite(finding.location.point.y));
  assert.ok(Number.isFinite(finding.location.point.z));
  assert.ok(planned.value);
  assert.equal(planned.value.end, both.time);
  assert.deepEqual(planned.value.events, [{ name: "station", time: both.time }]);
  assert.deepEqual(planned.value.posture(0), opening);
});

test("retains both material palm stations through a prepared interval", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const opening: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    { x: 0, y: 0.12, z: 0 },
    0,
  );
  const closing: IAutoMovieMotionHumanPosture = { ...opening };
  const display: ReturnType<typeof prepareDisplayHumanPosture> =
    prepareDisplayHumanPosture(body);
  const resolve: ReturnType<typeof preparePoseBones> =
    preparePoseBones(body, ["leftHand", "rightHand"]);
  const grips: readonly ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip>[] =
    [
      AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" }),
      AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" }),
    ];
  const stations: readonly IAutoMovieVector3[] = points(opening);
  const parts: readonly ("leftHand" | "rightHand")[] = [
    "leftHand",
    "rightHand",
  ];
  const contacts: readonly ISupportContactPlaced[] = parts.map(
    (part, index): ISupportContactPlaced => ({
      part,
      target: { kind: "prop", subject: "line", point: part },
      kind: "grip",
      placed: 0,
      identity: index,
      limb: index,
    }),
  );
  const end: number = 5 / 60;
  // The nominal body shifts sideways while the two material targets stay fixed.
  const nominal = (
    _ratio: number,
    time: number,
  ): IAutoMovieMotionHumanPosture => ({
    ...opening,
    root: {
      ...opening.root,
      x: opening.root.x + 0.015 * Math.sin((Math.PI * time) / end),
    },
  });
  const prepare: ReturnType<typeof prepareSupportStationInterval> =
    prepareSupportStationInterval(body, { offset: 0, fixed: () => true });
  const read: ISupportInterval["write"] = requireMotionValue(prepare(
    { time: 0, posture: opening },
    { time: end, posture: closing },
    contacts,
    (contact): IAutoMovieVector3 => stations[contact.identity]!,
    nominal,
  ));

  const times: readonly number[] = Array.from(
    { length: 81 },
    (_, index): number => index * end / 80,
  );
  const placed: readonly IAutoMovieMotionHumanPosture[] = times.map(
    (time): IAutoMovieMotionHumanPosture => read(0, time),
  );
  assert.equal(placed[0], opening);
  assert.equal(placed.at(-1), closing);
  assert.ok(
    AutoMovieEngineVector3.distance(
      points(nominal(0, end / 2))[0]!,
      stations[0]!,
    ) > AutoMovieEngineFilmTolerance.SITE,
  );
  for (const posture of placed)
    points(posture).forEach((point, index) =>
      assert.ok(
        AutoMovieEngineVector3.distance(point, stations[index]!) <=
          AutoMovieEngineFilmTolerance.SITE,
      ),
    );
  assert.deepEqual(
    [...times].reverse().map((time) => read(0, time)),
    [...placed].reverse(),
  );

  function points(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3[] {
    const bones: IAutoMovieResolvedBones = resolve(display(posture));
    return grips.map((grip): IAutoMovieVector3 => grip(bones).position);
  }
});
