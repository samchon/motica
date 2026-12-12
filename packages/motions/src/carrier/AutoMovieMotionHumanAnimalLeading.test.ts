import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLeadAnimal,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { GripGeometryFixture } from "../internal/test/motions/authoring/GripGeometryFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanAnimalLeading } from "./AutoMovieMotionHumanAnimalLeading";

/**
 * Keep the handler's hand on a lead frame supplied by an independent motion.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The fixture supplies the articulated lead frame, and the cases cover the timed grip and an unavailable site.
 * @evidence contracts/development/testing.md#behavioral-verification The public overlay prepares a plan on a stored body with an explicitly posed lead site.
 * @evidence contracts/development/testing.md#independent-expectations A half-second approach and release on a two-second clock put the grip at 0.5 s and the release at 1.5 s. The animal remains owned by its independent motion.
 */
test("the handler's authored grip reads the live lead through release", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const rail: IAutoMovieMotionHumanProp = GripGeometryFixture.stockRail();
  const site: IAutoMovieAffordance = { ...rail.affordances![0]!, id: "lead", kind: "rein" };
  const x: number = body.poseResolution.resolveMap(entry.entry.pose)[
    AutoMovieEngineBoneIndex.rightUpperArm
  ]!.worldPosition.x;
  const frame: IAutoMovieRigidTransform = {
    ...rail.frame,
    position: { ...rail.frame.position, x },
  };
  const movement = (time: number): IAutoMovieRigidTransform => ({
    ...frame,
    position: { ...frame.position, z: frame.position.z + 0.02 * time },
  });
  const prop: IAutoMovieMotionHumanProp = {
    ...rail,
    subject: "animal",
    frame,
    motion: movement,
    points: {
      lead: { point: site.frame.translation, normal: { x: 0, y: 1, z: 0 } },
    },
    affordances: [site],
    point: () => (time: number): IAutoMovieMotionHumanProp.IPlacedPoint => {
      const posed: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
        movement(time),
      )({ position: site.frame.translation, rotation: site.frame.rotation });
      return { point: posed.position, rotation: posed.rotation, normal: { x: 0, y: 1, z: 0 } };
    },
  };
  const params: IAutoMovieMotionHumanLeadAnimal = {
    on: "animal", hand: "right", duration: 2, transition: 0.5,
  };
  const base: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLeadAnimal> =
    motionActionContext(body, params, { props: [prop] });
  const reader: IAutoMovieMotionHumanPropReader = {
    ...base.prop(prop.subject),
    prepareSite(id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
      assert.equal(id, site.id);
      const read: ReturnType<NonNullable<typeof prop.point>> = prop.point!(id);
      return (time: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
        const posed: IAutoMovieMotionHumanProp.IPlacedPoint = read(time, {})!;
        return { success: true, value: { position: posed.point, rotation: posed.rotation! } };
      };
    },
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLeadAnimal> = {
    ...base,
    prop: (id: string): IAutoMovieMotionHumanPropReader =>
      id === prop.subject ? reader : base.prop(id),
  };
  const plan: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanAnimalLeading.leadAnimal(context));
  assert.ok(plan.overlay);
  assert.equal(plan.decisive, "grip");
  assert.ok(nclose(plan.events.find(({ name }) => name === "grip")!.time, 0.5));
  assert.ok(nclose(plan.events.find(({ name }) => name === "release")!.time, 1.5));
  assert.ok(plan.inputs.some(({ target }) =>
    target.type === "site" && target.entity === "animal" && target.site === "lead",
  ));
  const grip: IAutoMovieMotionHumanPreparedContact | undefined =
    plan.contacts.find(({ part, kind }) => part === "rightHand" && kind === "grip");
  assert.ok(grip?.support.kind === "prop" && grip.support.subject === "animal");
  assert.equal(grip.support.carries, false);
  assert.deepEqual(plan.holds, []);
  const missing: ReturnType<typeof AutoMovieMotionHumanAnimalLeading.leadAnimal> =
    AutoMovieMotionHumanAnimalLeading.leadAnimal({
      ...context, params: { ...params, point: "absent" },
    });
  assert.ok(!missing.success);
  assert.equal(missing.value, null);
  assert.equal(missing.errors[0]!.kind, "affordance");
  assert.equal(missing.errors[0]!.axis, "on");
  assert.equal(missing.errors[0]!.value, "animal.absent");
});

test("reports the clock, occupied hand and missing animal together at entry", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanLeadAnimal = {
    on: "animal", hand: "left", duration: 2, transition: 1,
  };
  const result: ReturnType<typeof AutoMovieMotionHumanAnimalLeading.leadAnimal> =
    AutoMovieMotionHumanAnimalLeading.leadAnimal(motionActionContext(body, params, {
      offset: 7, holds: { left: "bag" },
    }));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map((error: IAutoMovieMotionError): unknown[] =>
      [error.axis, error.value, error.location?.filmTime]),
    [["transition", 1, 7], ["hand", "left", 7], ["prop", "animal", 7]],
  );
});
