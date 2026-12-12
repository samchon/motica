import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { buttonOpposite } from "./buttonOpposite";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const FILM: number = AutoMovieEngineFilmTolerance.RIGID;
const RADIUS: number = 0.004;
const HALF: number = Math.SQRT1_2;
// The aperture's +Y, its hand side, turned onto world +X.
const PLANE: IAutoMovieVector3 = { x: 0.1, y: 0.2, z: 0.3 };
const TURN: IAutoMovieQuaternion = { x: 0, y: 0, z: -HALF, w: HALF };

interface IInput {
  opening: IAutoMovieAffordance;
  shape: IAutoMoviePhysicalShape | undefined;
  thumb: IAutoMovieAffordance;
  initial: IAutoMovieVector3;
  delta: IAutoMovieVector3;
  direction: "close" | "open";
}

/** A button 13 mm behind a 6 mm aperture, swept 26 mm through it. */
function input(
  behind: number = 0.013,
  overrides: Partial<IInput> = {},
): IInput {
  const centre: IAutoMovieVector3 = { ...PLANE, x: PLANE.x - behind };
  const sphere: IAutoMoviePhysicalShapeSphere = {
    id: "button",
    kind: "sphere",
    material: "plastic",
    radius: RADIUS,
    transform: { position: centre, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
  return {
    opening: testAffordance("opening", "circular-aperture", PLANE, TURN, {
      radius: 0.006,
    }),
    shape: sphere,
    // The thumb's face points out of the sphere along world +Y.
    thumb: testAffordance("thumb", "surface", {
      ...centre,
      y: centre.y + RADIUS,
    }),
    initial: { x: 0, y: 0, z: 0.001 },
    delta: { x: 2 * behind, y: 0, z: 0 },
    direction: "close",
    ...overrides,
  };
}

function call(value: IInput): ReturnType<typeof buttonOpposite> {
  return buttonOpposite(
    value.opening,
    value.shape,
    value.thumb,
    value.initial,
    value.delta,
    value.direction,
  );
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(
      actual.x - expected.x,
      actual.y - expected.y,
      actual.z - expected.z,
    ) < 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function refusal(
  axis: string,
  value: (value: unknown) => boolean,
): (error: ReturnType<typeof readMotionFinding>) => boolean {
  return (error: ReturnType<typeof readMotionFinding>): boolean =>
    error.kind === "affordance" &&
    error.axis === axis &&
    value(error.value);
}

describe("buttonOpposite", () => {
  test("returns the sphere's pole opposite the thumb at the initial offset", () => {
    near(requireMotionValue(call(input())), { x: PLANE.x - 0.013, y: 0.2 - RADIUS, z: 0.301 });
    // A thumb inside the film off its radius still names the same pole.
    const base: IInput = input();
    near(
      requireMotionValue(call({
        ...base,
        thumb: testAffordance("thumb", "surface", {
          ...base.thumb.frame.translation,
          y: base.thumb.frame.translation.y + 0.9 * FILM,
        }),
      })),
      { x: PLANE.x - 0.013, y: 0.2 - RADIUS, z: 0.301 },
    );
    // Opening runs the same sweep from the hand side back through the plane.
    near(
      requireMotionValue(call(input(-0.013, { direction: "open" }))),
      { x: PLANE.x + 0.013, y: 0.2 - RADIUS, z: 0.301 },
    );
  });

  test("refuses an aperture that is not a fixed circle with a radius", () => {
    const base: IInput = input();
    for (const opening of [
      { ...base.opening, kind: "aperture" as const },
      { ...base.opening, radius: undefined },
      { ...base.opening, radius: 0 },
      { ...base.opening, rides: "slider" },
    ])
      assert.ok((refusal("fastener.opening", (value) => value === "opening"))(readMotionFinding(
        call({ ...base, opening }),
      )));
  });

  test("refuses a button with no spherical collider", () => {
    const base: IInput = input();
    for (const shape of [
      undefined,
      { ...(base.shape as IAutoMoviePhysicalShapeSphere), radius: 0 },
      {
        id: "button",
        kind: "box",
        material: "plastic",
        halfExtents: { x: RADIUS, y: RADIUS, z: RADIUS },
        transform: base.shape!.transform,
      } satisfies IAutoMoviePhysicalShape,
    ] as (IAutoMoviePhysicalShape | undefined)[])
      assert.ok((refusal("fastener.button", (value) => value === "thumb"))(readMotionFinding(
        call({ ...base, shape }),
      )));
  });

  test("refuses a thumb face off the sphere's radius along its +Y", () => {
    const base: IInput = input();
    const at: IAutoMovieVector3 = base.thumb.frame.translation;
    for (const thumb of [
      // One radius too far out.
      testAffordance("thumb", "surface", { ...at, y: at.y + RADIUS }),
      // On the radius but facing world +Z.
      testAffordance("thumb", "surface", at, { x: HALF, y: 0, z: 0, w: HALF }),
    ])
      assert.ok((refusal("fastener.button", (value) => value === "thumb"))(readMotionFinding(
        call({ ...base, thumb }),
      )));
  });

  test("refuses a sweep that misses the aperture or a side of its plane", () => {
    // The swept sphere needs its radius plus its 1 mm offset in the plane.
    const needed: number = RADIUS + 0.001;
    const wide = (value: unknown): boolean =>
      typeof value === "number" && Math.abs(value - needed) < 1e-12;
    const base: IInput = input();
    assert.doesNotThrow(() =>
      requireMotionValue(call({
        ...base,
        opening: { ...base.opening, radius: needed - FILM + 1e-4 },
      })),
    );
    for (const value of [
      // Narrower than the swept sphere beyond the film.
      { ...base, opening: { ...base.opening, radius: needed - FILM - 1e-4 } },
      // A stroke that leaves the sphere straddling the plane.
      { ...base, delta: { x: 0.015, y: 0, z: 0 } },
      // A start that already straddles the plane.
      input(0.002),
      // Opening from the hand side runs the sweep backwards.
      { ...base, direction: "open" as const },
    ])
      assert.ok((refusal("fastener.opening", wide))(readMotionFinding(
        call(value),
      )));
  });
});
