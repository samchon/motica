import type { IAutoMovieMotionError } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanShift,
  IAutoMovieVector3,
} from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareSeatedShift } from "./prepareSeatedShift";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

interface IShiftCase {
  params: IAutoMovieMotionHumanShift.IParams;
  slide: number;
  end: number;
  off: number;
  contact: number;
}

test("keeps the signed slide and its supported hold on the planned clock", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entering = motionActionContext(body, {
    seat: {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    },
  });
  const sit: NonNullable<ReturnType<typeof AutoMovieMotionHumanSeatedTransitions.sit>["value"]> = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.sit(entering));
  assert.ok(sit.ends?.kind === "seated");
  const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(
    sit.end - 1e-6,
    [],
    undefined,
    entering.entry.posture,
  );
  const seated = { posture, base: sit.ends, supports: sit.contacts.filter(({ end }) => end === 1) };
  const options: readonly IShiftCase[] = [
    { params: { by: 0.1 }, slide: 0.7, end: 1.2, off: 0.105, contact: 0.595 },
    { params: { by: -0.08, hold: 0.25 }, slide: 0.68, end: 0.93, off: 0.102, contact: 0.578 },
  ];
  const display = motionActionContext.prepareDisplay(body);
  const seat = body.surfaces.sockets.seat;
  const seatAt = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(seat);
  for (const { params, slide, end, off, contact } of options) {
    const context = motionActionContext(body, params, seated);
    const shifted = requireMotionValue(prepareSeatedShift(context));
    assert.ok(Math.abs(shifted.end - end) < 1e-12);
    assert.equal(shifted.ends, context.entry.base);
    assert.equal(shifted.decisive, "seatContact");
    assert.deepEqual(shifted.events.map(({ name }) => name), ["seatOff", "seatContact"]);
    assert.ok(Math.abs(shifted.events[0]!.time - off) < 1e-12);
    assert.ok(Math.abs(shifted.events[1]!.time - contact) < 1e-12);
    assert.equal(shifted.interrupts.rise?.[0]?.window.start, "seatContact");
    for (const part of ["leftFoot", "rightFoot", "seat"])
      assert.ok(shifted.contacts.some((window) => window.part === part && window.start === 0 && window.end === 1));

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, shifted);
    const at = (t: number) => read(t, [], undefined, context.entry.posture);
    const from = at(0);
    const held = at(shifted.end - 1e-6);
    assert.deepEqual(at(slide).root, held.root);
    assert.deepEqual(at((slide + end) / 2).root, held.root);
    assert.deepEqual(at(slide).root, held.root);
    const startBones = display(from).bones;
    const endBones = display(held).bones;
    const startSeat = seatAt(startBones[AutoMovieEngineBoneIndex[seat.bone]]!);
    const endSeat = seatAt(endBones[AutoMovieEngineBoneIndex[seat.bone]]!);
    const travelled: number = endSeat.x - startSeat.x;
    assert.ok(
      Math.abs(travelled - params.by) <= AutoMovieEngineFilmTolerance.SITE,
      `expected ${params.by} m of seated travel, read ${travelled} m`,
    );
    for (const foot of ["leftFoot", "rightFoot"] as const) {
      const a: IAutoMovieVector3 = startBones[AutoMovieEngineBoneIndex[foot]]!.worldPosition;
      const b: IAutoMovieVector3 = endBones[AutoMovieEngineBoneIndex[foot]]!.worldPosition;
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= AutoMovieEngineFilmTolerance.SITE);
    }
  }

  const missed = readMotionFinding(prepareSeatedShift(motionActionContext(body, { by: -0.5 }, seated)));
  assert.equal(missed.path, "by");
  assert.equal(missed.value, -0.5);
  {
    const finding: IAutoMovieMotionError = readMotionFinding(prepareSeatedShift(motionActionContext(body, { by: 0.1 })));
    assert.ok(finding.axis === "base");
  }
});
