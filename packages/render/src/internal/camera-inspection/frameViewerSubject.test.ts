import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRenderViewerSubjectBounds } from "../../scene/IAutoMovieRenderViewerSubjectBounds";
import type { IAutoMovieRenderViewerSubjectLens } from "../../scene/IAutoMovieRenderViewerSubjectLens";
import type { IAutoMovieRenderViewerSubjectPose } from "../../scene/IAutoMovieRenderViewerSubjectPose";
import type { IAutoMovieRenderViewerViewpoint } from "../../scene/IAutoMovieRenderViewerViewpoint";
import { frameViewerSubject } from "./frameViewerSubject";

describe("frameViewerSubject", (): void => {
  /** Tolerance of the closed-form trigonometry, metres. */
  const TOLERANCE: number = 1e-12;

  // A 2 m cube centred at (2, 3, 4): its bounding sphere radius is sqrt(3).
  const cube: IAutoMovieRenderViewerSubjectBounds = {
    min: { x: 1, y: 2, z: 3 },
    max: { x: 3, y: 4, z: 5 },
  };
  const radius: number = Math.sqrt(3);
  const square: IAutoMovieRenderViewerSubjectLens = { fovDeg: 60, aspect: 1 };

  function view(
    azimuthDeg: number,
    elevationDeg: number,
    distanceFactor: number = 1,
  ): IAutoMovieRenderViewerViewpoint {
    return { id: "view", azimuthDeg, elevationDeg, distanceFactor };
  }

  function close(actual: number, expected: number, name: string): void {
    assert.ok(Math.abs(actual - expected) <= TOLERANCE, `${name}: ${actual} vs ${expected}`);
  }

  function eyeOffset(pose: IAutoMovieRenderViewerSubjectPose): [number, number, number] {
    return [
      pose.position.x - pose.target.x,
      pose.position.y - pose.target.y,
      pose.position.z - pose.target.z,
    ];
  }

  test("aims at the box centre from the viewpoint's azimuth and elevation", (): void => {
    // A 30-degree half field fits the sphere at radius / sin(30) = 2 * radius.
    const distance: number = 2 * radius * 1.25;
    const cases: readonly (readonly [string, IAutoMovieRenderViewerViewpoint, [number, number, number]])[] = [
      ["front", view(0, 0, 1.25), [0, 0, distance]],
      ["side", view(90, 0, 1.25), [distance, 0, 0]],
      ["top", view(0, 90, 1.25), [0, distance, 0]],
    ];
    for (const [name, viewpoint, expected] of cases) {
      const pose: IAutoMovieRenderViewerSubjectPose = frameViewerSubject(cube, viewpoint, square);
      assert.deepEqual(pose.target, { x: 2, y: 3, z: 4 }, name);
      const [x, y, z] = eyeOffset(pose);
      close(x, expected[0], `${name} axis 0`);
      close(y, expected[1], `${name} axis 1`);
      close(z, expected[2], `${name} axis 2`);
      close(pose.near, (distance - radius) / 2, `${name} near`);
      close(pose.far, distance + 5 * radius, `${name} far`);
      assert.equal(pose.lens, square);
    }
  });

  test("fits the narrower field of a portrait lens", (): void => {
    // Aspect 1/2 halves tan(30 deg) horizontally.
    const half: number = Math.atan(Math.tan(Math.PI / 6) / 2);
    const pose: IAutoMovieRenderViewerSubjectPose = frameViewerSubject(cube, view(0, 0), {
      fovDeg: 60,
      aspect: 0.5,
    });
    close(eyeOffset(pose)[2], radius / Math.sin(half), "distance");
  });

  test("floors a degenerate box's radius and a vanishing near gap", (): void => {
    const point: IAutoMovieRenderViewerSubjectBounds = {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 0, y: 0, z: 0 },
    };
    // Half a metre over sin(30 deg) is one metre.
    close(eyeOffset(frameViewerSubject(point, view(0, 0), square))[2], 1, "point distance");
    // Factor 1/2 puts the eye on the sphere: the near plane takes its floor.
    const touching: IAutoMovieRenderViewerSubjectPose = frameViewerSubject(cube, view(0, 0, 0.5), square);
    close(touching.near, radius / 1000, "near floor");
  });

  test("fits a centimetre-scale subject at its own apparent size", (): void => {
    const insect: IAutoMovieRenderViewerSubjectBounds = {
      min: { x: -0.01, y: 0, z: 0 },
      max: { x: 0.01, y: 0, z: 0 },
    };
    // A 30° half field fits the 1 cm radius at 2 cm.
    const pose: IAutoMovieRenderViewerSubjectPose = frameViewerSubject(insect, view(0, 0), square);
    close(eyeOffset(pose)[2], 0.02, "distance");
  });

  test("refuses a lens outside its angular and aspect domains", (): void => {
    const lenses: readonly (readonly [IAutoMovieRenderViewerSubjectLens, RegExp])[] = [
      [{ fovDeg: 0, aspect: 1 }, /field of view must be within \(0, 180\) degrees, not 0/u],
      [{ fovDeg: 180, aspect: 1 }, /field of view must be within \(0, 180\) degrees, not 180/u],
      [{ fovDeg: 60, aspect: 0 }, /aspect must be positive, not 0/u],
    ];
    for (const [lens, message] of lenses)
      assert.throws((): unknown => frameViewerSubject(cube, view(0, 0), lens), message);
  });
});
