import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IQuadrupedHoofTrackStance } from "./IQuadrupedHoofTrackStance";
import { prepareAnchorQuadrupedHoofTrack } from "./prepareAnchorQuadrupedHoofTrack";
import type { QuadrupedHoofTrackAnchor } from "./QuadrupedHoofTrackAnchor";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const LANDED: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } };
const STANCE: IQuadrupedHoofTrackStance = {
  duty: 0.5,
  touchdown: 0,
  release: 1,
  landed: { distance: 4, speed: 1, progress: 4, curvature: 0, reverse: false, placement: LANDED },
  travel: 1,
};
const REST: IAutoMovieVector3 = { x: 0.3, y: 0, z: 0.5 };

function footing(landing: AutoMovieArchetypeQuadrupedFooting.IPlan["landing"]): AutoMovieArchetypeQuadrupedFooting.IPlan {
  return { swingLift: 0, poles: [], surfaceAt: () => undefined, landing, verify: () => ({ success: true, value: null }) };
}

/** Moves a footprint a metre along +X, as a clearance push might. */
function aside(point: IAutoMovieVector3): IAutoMovieVector3 {
  return { ...point, x: point.x + 1 };
}

describe("prepareAnchorQuadrupedHoofTrack", (): void => {
  test("anchors a straight stance on the body path without a footing", (): void => {
    assert.deepEqual(prepareAnchorQuadrupedHoofTrack(REST, STANCE, 2, false, undefined, aside), {
      kind: "straight",
      local: 1,
      progress: 4,
      travel: 1,
    });
  });

  test("anchors a world stance at its cleared footprint without a footing", (): void => {
    assert.deepEqual(prepareAnchorQuadrupedHoofTrack(REST, STANCE, 0.5, true, undefined, aside), {
      kind: "world",
      point: { x: 1.3, y: 0, z: 1 },
      rotation: IDENTITY,
      landed: LANDED,
      released: { ...LANDED, translation: { x: 0, y: 0, z: 1 } },
      ground: undefined,
    });
  });

  test("lands a world stance on the authored surface under its footprint", (): void => {
    const turned: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    const read: IAutoMovieVector3[] = [];
    const anchor: QuadrupedHoofTrackAnchor = prepareAnchorQuadrupedHoofTrack(
      REST,
      STANCE,
      0.5,
      false,
      footing((point: IAutoMovieVector3): ReturnType<AutoMovieArchetypeQuadrupedFooting.IPlan["landing"]> => {
        read.push(point);
        return { success: true, value: { point: { ...point, y: 0.25 }, normal: { x: 0, y: 1, z: 0 }, surface: "step", rotation: turned, depth: 0 } };
      }),
      aside,
    );
    assert.deepEqual(read, [{ x: 1.3, y: 0, z: 1 }]);
    assert.equal(anchor.kind, "world");
    if (anchor.kind !== "world") return;
    assert.deepEqual(anchor.point, { x: 1.3, y: 0.25, z: 1 });
    assert.equal(anchor.rotation, turned);
    assert.equal(anchor.ground?.surface, "step");
  });

  test("keeps the refusal of a footprint no surface covers for the read that needs it", (): void => {
    const refusal: IAutoMovieArchetypeError = createArchetypeError({
      kind: "site",
      archetype: "horse",
      axis: "footing",
      value: 0,
      reason: "no plane covers the foothold",
      fix: "author a plane there",
    });
    assert.deepEqual(
      prepareAnchorQuadrupedHoofTrack(REST, STANCE, 0.5, true, footing(() => ({ success: false, value: null, errors: [refusal] })), aside),
      { kind: "uncovered", errors: [refusal] },
    );
  });
});
