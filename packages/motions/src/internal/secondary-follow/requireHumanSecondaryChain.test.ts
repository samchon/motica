import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBone, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanActionContext, IAutoMovieMotionError } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireHumanSecondaryChain } from "./requireHumanSecondaryChain";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("requireHumanSecondaryChain", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});

  function refuses(
    result: ReturnType<typeof requireHumanSecondaryChain>,
    axis: string,
    value: unknown,
    reason: string,
  ): void {
    const error: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(error.kind, "parameter");
    assert.equal(error.axis, axis);
    assert.deepEqual(error.value, value);
    assert.equal(error.reason, reason);
    assert.equal(error.performer, context.subject);
  }

  test("admits a chain whose bones each hang from the one before, the first from the driver", (): void => {
    assert.ok(requireHumanSecondaryChain(context, "leftLowerArm", ["leftHand"]).success);
    assert.ok(requireHumanSecondaryChain(context, "leftUpperArm", ["leftLowerArm", "leftHand"]).success);
  });

  test("refuses an empty chain, a broken link and a bone the body lacks", (): void => {
    refuses(
      requireHumanSecondaryChain(context, "leftLowerArm", []),
      "chain", [], "a follow needs at least one bone to swing",
    );
    refuses(
      requireHumanSecondaryChain(context, "leftUpperArm", ["leftHand"]),
      "chain[0]",
      "leftHand",
      "leftHand hangs from leftLowerArm, not from leftUpperArm",
    );
    refuses(
      requireHumanSecondaryChain(context, "leftUpperArm", ["leftLowerArm", "rightHand"]),
      "chain[1]",
      "rightHand",
      "rightHand hangs from rightLowerArm, not from leftLowerArm",
    );
    const handless: IAutoMovieMotionHumanBody = {
      ...body,
      skeleton: {
        ...body.skeleton,
        bones: body.skeleton.bones.filter(
          (bone: IAutoMovieBone): boolean => bone.bone !== "leftHand",
        ),
      },
    };
    refuses(
      requireHumanSecondaryChain({ ...context, body: handless }, "leftLowerArm", ["leftHand"]),
      "chain[0]", "leftHand", "the body has no bone leftHand",
    );
  });
});
