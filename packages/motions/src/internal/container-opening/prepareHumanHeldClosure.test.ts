import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieMotionHumanPrepared, IAutoMovieRigidTransform } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanHeldClosure } from "./prepareHumanHeldClosure";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareHumanHeldClosure", () => {
  test("carries the vessel in the steady hand while turning and lifting the closure to decisive 'opened'", async () => {
    const body = await humanFixtureBody("m-average");
    const baseContext = motionActionContext(body, {});
    const display = motionActionContext.prepareDisplay(body)(baseContext.entry.posture);
    const rightHand = display.bones[AutoMovieEngineBoneIndex.rightHand]!;
    const leftHand = display.bones[AutoMovieEngineBoneIndex.leftHand]!;
    const frameOrigin: IAutoMovieRigidTransform = {
      position: {
        x: rightHand.worldPosition.x,
        y: rightHand.worldPosition.y,
        z: rightHand.worldPosition.z + 0.1,
      },
      rotation: IDENTITY,
    };

    const params: AutoMovieMotionHumanUtensilTasks.IClosureCourse = {
      side: "right",
      steady: "left",
      frame: { type: "world", transform: frameOrigin },
      loosened: { position: { x: 0, y: 0.01, z: 0 }, rotation: rightHand.worldRotation },
      lifted: { position: { x: 0, y: 0.08, z: 0 }, rotation: rightHand.worldRotation },
      turnSeconds: 0.45,
      liftSeconds: 0.3,
    };
    const context = motionActionContext(body, params, {
      holds: { left: "jar", right: "lid" },
      carried: {
        left: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
        right: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      },
      props: [
        {
          subject: "jar",
          frame: { position: leftHand.worldPosition, rotation: leftHand.worldRotation },
          points: {},
        },
        { subject: "lid", frame: frameOrigin, points: {} },
      ],
    });

    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanHeldClosure(
      context,
      "jar",
      "lid",
      "openJar",
    ));
    assert.ok(Math.abs(prepared.end - 0.75) <= 1e-12);
    assert.equal(prepared.decisive, "opened");
    assert.deepEqual(
      prepared.events.map((e) => [e.name, Number(e.time.toFixed(6))]),
      [
        ["loosened", 0.45],
        ["opened", 0.75],
      ],
    );
    assert.ok(prepared.contacts.some((c) => c.part === "leftHand" && c.kind === "grip"));
    assert.ok(prepared.contacts.some((c) => c.part === "rightHand" && c.kind === "grip"));
  });

  test("refuses absent vessel or closure custody and negative turn seconds", async () => {
    const body = await humanFixtureBody("m-average");
    const frame: IAutoMovieRigidTransform = { position: { x: 0, y: 1.0, z: 0.3 }, rotation: IDENTITY };
    const params: AutoMovieMotionHumanUtensilTasks.IClosureCourse = {
      side: "right",
      steady: "left",
      frame: { type: "world", transform: frame },
      loosened: frame,
      lifted: frame,
      turnSeconds: 0.4,
      liftSeconds: 0.3,
    };
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanHeldClosure(motionActionContext(body, params), "jar", "lid", "openJar"),
    );
    assert.equal(missing.kind, "affordance");
    const negative: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanHeldClosure(
          motionActionContext(body, { ...params, turnSeconds: -0.1 }),
          "jar",
          "lid",
          "openJar",
      ),
    );
    assert.equal(negative.kind, "parameter");
  });
});
