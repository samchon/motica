import { vclose } from "@automovie/config";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { drivenCarrierFixture } from "../test/motions/authoring/drivenCarrierFixture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("places open-palm support on either material wall of a round bar", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const prop: ReturnType<typeof drivenCarrierFixture> = drivenCarrierFixture(body);
  const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {}, { props: [prop] });
  const site = { type: "site", entity: prop.subject, site: "left" } as const;
  const centre: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: site })(0)).position;

  for (const sign of [-1, 1]) {
    const normal: IAutoMovieVector3 = { x: 0, y: 0, z: sign };
    const face: NonNullable<ReturnType<typeof AutoMovieMotionHumanHand.palmSupport>["value"]> = requireMotionValue(AutoMovieMotionHumanHand.palmSupport(context, {
      target: site,
      normal,
    }));
    const placed: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: face.target })(0));
    assert.ok(vclose(placed.position, { ...centre, z: centre.z + sign * 0.018 }, 1e-9));
    assert.ok(vclose(
      AutoMovieEngineQuaternion.rotateVector(placed.rotation, { x: 0, y: 1, z: 0 }),
      normal,
      1e-9,
    ));
  }
  const result: ReturnType<typeof AutoMovieMotionHumanHand.palmSupport> = AutoMovieMotionHumanHand.palmSupport(context, {
    target: site,
    normal: { x: 1, y: 0, z: 0 },
  });
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "target");
  assert.deepEqual(error.location?.point, centre);
});
