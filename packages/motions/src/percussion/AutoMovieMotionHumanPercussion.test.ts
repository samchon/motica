import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeInstrument,
  AutoMovieArchetypeSideDrum,
} from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPercussion,
  AutoMovieMotionHumanPosture,
} from "../index";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

describe("percussion full stroke plan", () => {
  /** One stock instrument and the public template that strikes its surface. */
  interface IRow {
    axis: "cymbal" | "drum";
    site: "edge" | "head";
    model: IAutoMovieMotionHumanObject.IModel;
    prepare(
      context: IAutoMovieMotionHumanActionContext,
      hand: AutoMovieHumanSide,
    ): ReturnType<typeof AutoMovieMotionHumanPercussion.cymbalStrike>;
  }

  /**
   * Both percussion rows select their named surface and keep the same grip.
   *
   * Scenarios:
   * 1. A stock cymbal edge and drum head each meet the bead at `contact1`.
   * 2. The rebound revisits `ready`, then the stick returns to its entered pose.
   * 3. A tilted surface, a portable instrument and the wrong hand refuse.
   */
  test("Both percussion rows select their named surface and keep the same grip", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest.entry.posture,
      joints: {
        ...rest.entry.posture.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture },
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones: ReturnType<IAutoMovieMotionHumanBody["poseResolution"]["prepareBones"]> =
      body.poseResolution.prepareBones(["rightHand"]);
    const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      bones.map(entry.entry.pose)[AutoMovieEngineBoneIndex.rightHand]!,
    );
    const stick: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "stick",
      AutoMovieArchetypeInstrument.createDrumstick(),
      { type: "floor", at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    );
    const tip: IAutoMovieMotionHumanProp.IPointsEntry = stick.points.face!;
    const yaw: number = 90;
    const surfaceRotation: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(yaw);
    const facing: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      surfaceRotation,
      { x: 0, y: 0, z: 1, w: 0 },
    );
    const face: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(wrist.position, {
        x: 0,
        y: -0.02,
        z: 0.27,
      }),
      rotation: facing,
    };
    const stickFrame: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareParent({
        position: tip.point,
        rotation: stick.affordances!.find(({ id }) => id === "face")!.frame.rotation,
      })(face);
    const wristPoint: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(wrist)(face.position);
    const surface: IAutoMovieVector3 = AutoMovieEngineVector3.add(face.position, {
      x: 0,
      y: -0.125,
      z: 0,
    });
    const rows: readonly IRow[] = [
      {
        axis: "cymbal",
        site: "edge",
        model: AutoMovieArchetypeInstrument.createCymbal(),
        prepare: (context, hand) =>
          AutoMovieMotionHumanPercussion.cymbalStrike({
            ...context,
            params: { cymbal: "instrument", stick: "stick", hand },
          }),
      },
      {
        axis: "drum",
        site: "head",
        model: requireArchetypeFixture(AutoMovieArchetypeSideDrum.create()),
        prepare: (context, hand) =>
          AutoMovieMotionHumanPercussion.sideDrumStrike({
            ...context,
            params: { drum: "instrument", stick: "stick", hand },
          }),
      },
    ];
    for (const { axis, site, model, prepare } of rows) {
      const local: IAutoMovieVector3 = model.affordances!.find(
        ({ id }) => id === site,
      )!.frame.translation;
      const instrument: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
        "instrument",
        model,
        {
          type: "floor",
          at: AutoMovieEngineVector3.subtract(
            surface,
            AutoMovieEngineQuaternion.rotateVector(surfaceRotation, local),
          ),
          yaw,
          fixed: true,
        },
      );
      const context = (prop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanActionContext =>
        motionActionContext(
          body,
          {},
          {
            posture,
            holds: { right: stick.subject },
            props: [{ ...stick, frame: stickFrame }, prop],
          },
        );
      const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(
        context(instrument),
        "right",
      ));
      const cues: readonly IAutoMovieMotionEvent[] = prepared.events.filter(
        ({ name }) => name === "ready" || name === "contact1" || name === "recover",
      );
      assert.deepStrictEqual(cues.map(({ name }) => name), ["ready", "contact1", "recover"], `${axis} names its three stroke keys once`);
      const ready: number = cues[0]!.time;
      const contact: number = cues[1]!.time;
      const recover: number = cues[2]!.time;
      assert.deepStrictEqual(prepared.decisive, "contact1", `${axis} contact is decisive`);
      assert.ok(0 < ready && ready < contact && contact < recover && recover < prepared.end &&
        nclose(contact - ready, recover - contact, 1e-12) &&
        nclose(ready, prepared.end - recover, 1e-12), `${axis} has symmetric delivery and recovery spans`);
      assert.ok(prepared.contacts.some(({ part, kind, start, end, support }) =>
          part === "rightHand" && kind === "grip" && start === 0 && end === 1 &&
          support.kind === "prop" && support.subject === stick.subject,
        ) &&
        prepared.holds.some(({ prop, side, start }) =>
          prop === stick.subject && side === "right" && start === 0,
        ) && prepared.launches.length === 0, `${axis} keeps right-hand custody over the full stroke`);

      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
      const beadAt = (seconds: number): IAutoMovieVector3 => {
        const shown: IAutoMovieMotionHumanPosture = read(
          seconds,
          [],
          undefined,
          posture,
        );
        const hand: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
          bones.map(display(shown))[AutoMovieEngineBoneIndex.rightHand]!,
        );
        return AutoMovieEngineRigidTransform.preparePoint(hand)(wristPoint);
      };
      const rebound: IAutoMovieVector3 = beadAt(recover);
      const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
      assert.ok(rebound.y > surface.y + tolerance &&
        AutoMovieEngineVector3.distance(rebound, beadAt(ready)) <= tolerance, `${axis} rebound clears the surface and revisits the raised key`);
      assert.ok(AutoMovieEngineVector3.distance(beadAt(contact), surface) <= tolerance, `${axis} bead meets the staged ${site}`);
      assert.ok(AutoMovieEngineVector3.distance(beadAt(prepared.end), face.position) <= tolerance, `${axis} bead returns to the entry point`);

      const tilted: IAutoMovieMotionHumanProp = {
        ...instrument,
        frame: {
          ...instrument.frame,
          rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
        },
      };
      for (const [label, prop, hand, refusalAxis] of [
        ["tilted surface", tilted, "right", axis],
        ["portable instrument", { ...instrument, fixed: false }, "right", axis],
        ["wrong hand", instrument, "left", "stick"],
      ] as const) {
        const refused: ReturnType<IRow["prepare"]> = prepare(context(prop), hand);
        assert.equal(refused.success, false, `${axis} refuses ${label}`);
        assert.deepStrictEqual(
          [refused.errors[0]?.kind, refused.errors[0]?.axis],
          ["affordance", refusalAxis],
          `${axis} locates ${label}`,
        );
      }
    }
  });
});
