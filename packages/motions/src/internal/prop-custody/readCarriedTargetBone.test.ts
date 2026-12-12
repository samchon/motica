import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readCarriedTargetBone } from "./readCarriedTargetBone";

const LOCAL_FRAME: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const OWN_WEAR: IAutoMovieMotionHumanProp.IWorn = {
  subject: "performer",
  bone: "hips",
  offset: LOCAL_FRAME,
};

function reader(
  subject: string,
  placement: Pick<IAutoMovieMotionHumanProp, "mounted" | "worn">,
): IAutoMovieMotionHumanPropReader {
  return {
    prop: { subject, frame: LOCAL_FRAME, points: {}, ...placement },
    frame: (): IAutoMovieRigidTransform => LOCAL_FRAME,
  };
}

test("reports an unstaged carrier instead of treating a mounted prop as stationary", (): void => {
  const result: ReturnType<typeof readCarriedTargetBone> = readCarriedTargetBone({
    subject: "performer",
    offset: 3,
    prop: (name: string): IAutoMovieMotionHumanPropReader => {
      if (name !== "target") throw refuseHumanMissing("prop", name, ["target"]);
      return reader(name, { mounted: { prop: "case", point: "socket", offset: LOCAL_FRAME } });
    },
  }, "target");
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "case");
  assert.equal(result.errors[0]!.location?.filmTime, 3);
});

test("uses the wearing performer's bone for a worn target", (): void => {
  assert.equal(
    requireMotionValue(readCarriedTargetBone(
      {
        subject: "performer",
        offset: 0,
        prop: (name: string): IAutoMovieMotionHumanPropReader => {
          assert.equal(name, "case");
          return reader(name, { worn: OWN_WEAR });
        },
      },
      "case",
    )),
    "hips",
  );
});

test("uses the worn carrier's bone for a target mounted on its socket", (): void => {
  const reads: string[] = [];
  const mounted: IAutoMovieMotionHumanProp.IMounted = {
    prop: "case",
    point: "socket",
    offset: LOCAL_FRAME,
  };
  assert.equal(
    requireMotionValue(readCarriedTargetBone(
      {
        subject: "performer",
        offset: 0,
        prop: (name: string): IAutoMovieMotionHumanPropReader => {
          reads.push(name);
          return reader(name, name === "target" ? { mounted } : { worn: OWN_WEAR });
        },
      },
      "target",
    )),
    "hips",
  );
  assert.deepEqual(reads, ["target", "case"]);
});

test("keeps targets on another performer or in the world in the world frame", (): void => {
  for (const prop of [{}, { worn: { ...OWN_WEAR, subject: "partner" } }]) {
    assert.equal(
      requireMotionValue(readCarriedTargetBone({
        subject: "performer",
        offset: 0,
        prop: (name: string): IAutoMovieMotionHumanPropReader => reader(name, prop),
      }, "target")),
      undefined,
    );
  }
});
