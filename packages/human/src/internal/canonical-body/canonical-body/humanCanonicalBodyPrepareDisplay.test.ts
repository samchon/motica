import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePose,
} from "@automovie/interface";

import { F_SMALL } from "../../test/people/F_SMALL";
import { M_LARGE } from "../../test/people/M_LARGE";

import { humanCanonicalBodyDisplay } from "./humanCanonicalBodyDisplay";
import { humanCanonicalBodyPrepare } from "./humanCanonicalBodyPrepare";
import { humanCanonicalBodyPrepareDisplay } from "./humanCanonicalBodyPrepareDisplay";

const rest: IAutoMoviePose = { skeleton: "shared", root: null, joints: [] };
const turned: IAutoMoviePose = {
  ...rest,
  root: {
    translation: { x: 0.3, y: 0.125, z: -0.2 },
    rotation: { x: 0, y: 0.6, z: 0, w: 0.8 },
    scale: { x: 1, y: 1, z: 1 },
  },
  joints: [
    { bone: "leftUpperArm", flexion: 0.5, abduction: 0.25, twist: null },
    { bone: "rightLowerLeg", flexion: 0.75, abduction: null, twist: null },
    { bone: "spine", flexion: null, abduction: null, twist: 0.125 },
  ],
};
const mirrored: IAutoMoviePose = {
  ...turned,
  joints: [
    { bone: "rightUpperArm", flexion: 0.5, abduction: 0.25, twist: null },
    { bone: "leftLowerLeg", flexion: 0.75, abduction: null, twist: null },
    { bone: "spine", flexion: null, abduction: null, twist: -0.125 },
  ],
};

void test("prepared bodies keep their own bind and posed data even under a shared rig id", () => {
  const fixtures = [F_SMALL, M_LARGE].map(({ params, mass }) =>
    humanCanonicalBodyPrepare(params, { mass, id: "shared" }),
  );
  const prepared = fixtures.map(humanCanonicalBodyPrepareDisplay);
  assert.notDeepEqual(prepared[0]!.bones, prepared[1]!.bones);
  const first = prepared[0]!.posed(turned);
  const issued = structuredClone(first);
  for (const index of [1, 0, 1]) {
    const body = fixtures[index]!;
    const reader = prepared[index]!;
    assert.deepEqual(reader.bones, humanCanonicalBodyDisplay(body).bones);
    for (const sample of [rest, mirrored, turned])
      assert.deepEqual(reader.posed(sample), humanCanonicalBodyDisplay(body, sample).posed);
  }
  assert.deepEqual(first, issued);
  assert.notDeepEqual(prepared[1]!.posed(turned), issued);

  const original = prepared[0]!.posed(rest);
  const translated = prepared[0]!.posed({
    ...rest,
    root: {
      translation: { x: 0.25, y: -0.125, z: 0.5 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  });
  for (const [index, placement] of translated.entries()) {
    const origin = original[index]!;
    assert.equal(placement.bone, origin.bone);
    for (const [axis, delta] of [["x", 0.5], ["y", -0.125], ["z", 0.25]] as const)
      assert.ok(Math.abs(placement.position[axis] - origin.position[axis] - delta) < 1e-12);
  }
});

void test("prepared display reads the body's joints and skeleton only while preparing", () => {
  const counts: IBodyReads = { joints: 0, skeleton: 0 };
  const source = humanCanonicalBodyPrepare(F_SMALL.params, {
    mass: F_SMALL.mass,
    id: "counted",
  });
  const body = counted(source, counts);
  const reader = humanCanonicalBodyPrepareDisplay(body);
  const prepared: IBodyReads = { ...counts };
  assert.ok(prepared.joints > 0 && prepared.skeleton > 0);

  // Repeated, reversed, shuffled, then interleaved with a second body.
  const other = humanCanonicalBodyPrepareDisplay(
    humanCanonicalBodyPrepare(M_LARGE.params, { mass: M_LARGE.mass, id: "other" }),
  );
  const samples: IAutoMoviePose[] = [rest, turned, mirrored];
  const order: IAutoMoviePose[] = [
    ...samples,
    ...samples,
    ...[...samples].reverse(),
    turned,
    rest,
    mirrored,
    turned,
  ];
  for (const sample of order) {
    reader.posed(sample);
    other.posed(sample);
  }
  assert.deepEqual(counts, prepared);
  for (const sample of samples)
    assert.deepEqual(
      reader.posed(sample),
      humanCanonicalBodyDisplay(source, sample).posed,
    );

  // Controlled reproduction: the one-shot display prepares on every call.
  humanCanonicalBodyDisplay(body, turned);
  assert.ok(counts.joints > prepared.joints);
  assert.ok(counts.skeleton > prepared.skeleton);
});

/** Reads of a body's prepared inputs. */
interface IBodyReads {
  joints: number;
  skeleton: number;
}

/** The body with getters counting reads of its joints and skeleton. */
function counted(
  body: IAutoMovieHumanCanonicalBody.IBody,
  counts: IBodyReads,
): IAutoMovieHumanCanonicalBody.IBody {
  return {
    ...body,
    get joints(): IAutoMovieHumanCanonicalBody.IBody["joints"] {
      ++counts.joints;
      return body.joints;
    },
    get skeleton(): IAutoMovieHumanCanonicalBody.IBody["skeleton"] {
      ++counts.skeleton;
      return body.skeleton;
    },
  };
}
