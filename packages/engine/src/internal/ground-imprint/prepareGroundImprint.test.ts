import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionGround,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineGroundImprint } from "../../space/AutoMovieEngineGroundImprint";
import { prepareGroundImprint } from "./prepareGroundImprint";

test("prepareGroundImprint admits a later concave press around an earlier press in its notch", (): void => {
  const ground: IAutoMovieMotionGround = { height: (): number => 1 };
  const material: AutoMovieEngineGroundImprint.IMaterial = {
    compliance: 0.125,
    compression: 1,
    depth: 0.5,
    repose: 45,
    spacing: 1,
  };
  const notch: AutoMovieEngineGroundImprint.IContact = {
    start: 1,
    end: 2,
    load: 4,
    outline: (): IAutoMovieVector3[] => [
      { x: 2, y: 0, z: 2 },
      { x: 4, y: 0, z: 2 },
      { x: 4, y: 0, z: 4 },
      { x: 2, y: 0, z: 4 },
    ],
  };
  const corner: AutoMovieEngineGroundImprint.IContact = {
    start: 2,
    end: 3,
    load: 24,
    outline: (): IAutoMovieVector3[] => [
      { x: 0, y: 0, z: 0 },
      { x: 4, y: 0, z: 0 },
      { x: 4, y: 0, z: 2 },
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 0, z: 4 },
      { x: 0, y: 0, z: 4 },
    ],
  };

  const result: ReturnType<typeof prepareGroundImprint> = prepareGroundImprint({
    ground,
    material,
    contacts: [notch, corner],
  });
  if (!result.success) assert.fail(result.errors[0]!.fix);
  const later: IAutoMovieMotionGround = result.value.at(2);
  const earlier: IAutoMovieMotionGround = result.value.at(1);
  // The notch covers 4 square metres and the corner covers 12.
  assert.equal(later.height(3, 3), 0.875);
  assert.equal(later.height(1, 3), 0.75);
  assert.equal(earlier.height(1, 3), 1);

  const overlap: ReturnType<typeof prepareGroundImprint> = prepareGroundImprint({
    ground,
    material,
    contacts: [
      {
        ...notch,
        outline: (t: number): IAutoMovieVector3[] =>
          notch.outline(t).map(
            ({ x, y, z }): IAutoMovieVector3 => ({ x: x - 1, y, z }),
          ),
      },
      corner,
    ],
  });
  if (overlap.success)
    assert.fail("The shifted press intersects the corner.");
  assert.equal(overlap.errors[0]!.path, "$input.contacts[1].outline");
});
