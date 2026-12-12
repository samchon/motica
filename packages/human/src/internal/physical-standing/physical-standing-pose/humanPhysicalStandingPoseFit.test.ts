import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieFitHumanPhysicalStandingPose,
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { M_AVERAGE } from "../../test/people/M_AVERAGE";
import { humanCanonicalBodyPrepare } from "../../canonical-body/canonical-body/humanCanonicalBodyPrepare";
import { humanPhysicalStandingPoseFit } from "./humanPhysicalStandingPoseFit";

const BODY: IAutoMovieHumanCanonicalBody.IBody = humanCanonicalBodyPrepare(M_AVERAGE.params, { id: "m-average", mass: M_AVERAGE.mass });

describe("humanPhysicalStandingPoseFit", () => {
  test("refuses a tolerance that is not positive and iterations outside 1 to 64", () => {
    for (const tolerance of [0, -1e-6]) refusal({ tolerance }, "input", "$input.tolerance");
    for (const iterations of [0, 65]) refusal({ iterations }, "input", "$input.iterations");
  });

  test("refuses a massless profile, a segment without a target and a target whose rotation is not unit", () => {
    refusal({ profile: { ...BODY.profile, mass: 0 } }, "input", "$input.profile.mass");
    const missing: Record<string, IAutoMovieRigidTransform> = neutral();
    delete missing["leftFoot"];
    refusal({ targets: missing }, "input", '$input.targets["leftFoot"]');
    const scaled: Record<string, IAutoMovieRigidTransform> = neutral();
    scaled["chest"] = { position: { x: 0, y: 1.3, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1.01 } };
    refusal({ targets: scaled }, "input", '$input.targets["chest"]');
  });

  test("refuses targets that pull a joint apart", () => {
    const pulled: Record<string, IAutoMovieRigidTransform> = neutral();
    const head: IAutoMovieRigidTransform | undefined = pulled["head"];
    assert.ok(head !== undefined);
    pulled["head"] = { position: { ...head.position, y: head.position.y + 0.01 }, rotation: head.rotation };
    refusal({ targets: pulled }, "anchor", "$input.targets");
  });

  test("refuses a profile whose leg chain is broken or whose foot carries no hull", () => {
    const broken: IAutoMoviePhysicalProfile = {
      ...BODY.profile,
      joints: BODY.profile.joints.filter((joint: IAutoMoviePhysicalJoint): boolean => joint.child !== "rightToes"),
    };
    refusal({ profile: broken }, "support-geometry", "$input.profile.joints");
    const round: IAutoMoviePhysicalProfile = {
      ...BODY.profile,
      segments: BODY.profile.segments.map(
        (segment: IAutoMoviePhysicalSegment): IAutoMoviePhysicalSegment =>
          segment.bone !== "leftFoot"
            ? segment
            : {
                ...segment,
                shapes: [{ kind: "sphere", id: "leftFoot", material: "skin", radius: 0.05, transform: segment.neutral }],
              },
      ),
    };
    refusal({ profile: round }, "support-geometry", "$input.profile.segments");
  });
});

function refusal(
  change: Partial<IAutoMovieFitHumanPhysicalStandingPose.IInput>,
  reason: IAutoMovieFitHumanPhysicalStandingPose.Refusal,
  path: string,
): void {
  const result: IAutoMovieFitHumanPhysicalStandingPose.IResult = humanPhysicalStandingPoseFit(input(change));
  if (result.success) assert.fail("Invalid standing input produced motor targets");
  assert.deepEqual(result.errors.map((error) => [error.domain, error.reason, error.path]), [
    ["geometry", reason, path],
  ]);
  assert.deepEqual(result.value, { targets: null, residual: null });
}

function neutral(): Record<string, IAutoMovieRigidTransform> {
  return Object.fromEntries(
    BODY.profile.segments.map((segment: IAutoMoviePhysicalSegment): [string, IAutoMovieRigidTransform] => [segment.bone, segment.neutral]),
  );
}

function input(change: Partial<IAutoMovieFitHumanPhysicalStandingPose.IInput>): IAutoMovieFitHumanPhysicalStandingPose.IInput {
  return { profile: BODY.profile, targets: neutral(), floor: 0, tolerance: 0.000025, iterations: 32, ...change };
}
