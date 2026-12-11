import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionTargetPerson,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import { resolveHumanReferenceTarget } from "./resolveHumanReferenceTarget";

describe("resolveHumanReferenceTarget", () => {
  /**
   * A person target's frame is the point its tangent lays beside the region on
   * the partner's curved surface, and the region's own point without one.
   * Each expected point is the engine's surface offset placed on the
   * partner's displayed bone, read apart from the frame pipeline.
   */
  test("reads a person target's laid point, not its region's point", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const partner: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
      { x: 0, y: 0, z: 0.6 },
      180,
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        subject: "a",
        partners: [
          {
            subject: "b",
            body,
            plan: syntheticHumanPlan({ duration: 2, posture: partner }),
          },
        ],
      },
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      AutoMovieMotionHumanPosture.prepareDisplay(body)(partner),
    );
    function world(frame: IAutoMovieHumanoidSurfaces.IFrame): IAutoMovieVector3 {
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        frame,
      )(bones[AutoMovieEngineBoneIndex[frame.bone]]!).point;
    }
    function read(target: IAutoMovieMotionTargetPerson): IAutoMovieVector3 {
      return requireMotionValue(prepareHumanFrameReader(
        context,
        requireMotionValue(resolveHumanReferenceTarget(context, { target })),
      )().at(0.5)).position;
    }
    const tangent: IAutoMovieHumanoidSurfaces.ITangent = { up: 0.03, out: 0.04 };
    const laid: IAutoMovieVector3 = world(
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfaceOffset(
        body.skeleton,
        body.profile,
        "abdomen",
      )(tangent),
    );
    const own: IAutoMovieVector3 = world(body.surfaces.regions.abdomen);
    const offset: IAutoMovieVector3 = read({
      kind: "person",
      subject: "b",
      region: "abdomen",
      tangent,
    });
    const plain: IAutoMovieVector3 = read({
      kind: "person",
      subject: "b",
      region: "abdomen",
    });
    assert.ok(AutoMovieEngineVector3.distance(offset, laid) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(plain, own) <= 1e-9);
    // A 50 mm offset moves the point at least 40 mm along the surface.
    assert.ok(AutoMovieEngineVector3.distance(offset, plain) > 0.04);
  });
});
