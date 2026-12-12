import assert from "node:assert/strict";
import { test } from "vitest";

import type { IPlaygroundComposition } from "@automovie/gallery";
import { MotionInventory } from "@automovie/gallery/compute";
import { MOTION_SOLO_DEFAULTS, MOTION_SOLO_TRIALS } from "./MOTION_SOLO_TRIALS";

void test("every standalone demonstration plays bound templates", () => {
  // Each pair is where a name is read and the template name it must bind.
  const names: readonly (readonly [string, string])[] = [
    ...[...MOTION_SOLO_DEFAULTS].map(
      ([key, action]: [string, IPlaygroundComposition.IAction]) =>
        [`default ${key}`, action.name] as const,
    ),
    ...[...MOTION_SOLO_TRIALS].flatMap(
      ([key, actions]: [string, readonly IPlaygroundComposition.IAction[]]) => [
        [`trial ${key}`, key] as const,
        ...actions.map(
          (action: IPlaygroundComposition.IAction) =>
            [`trial ${key}`, action.name] as const,
        ),
      ],
    ),
  ];
  assert.ok(names.length !== 0, "the site demonstrates motions alone");
  assert.deepEqual(
    names.filter(
      ([, name]: readonly [string, string]): boolean =>
        !MotionInventory.templates.has(name),
    ),
    [],
  );
});
