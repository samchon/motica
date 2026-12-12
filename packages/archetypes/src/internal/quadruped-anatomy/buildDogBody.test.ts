import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { buildDogBody } from "./buildDogBody";
import { DOG_BODY_MEASURES } from "./DOG_BODY_MEASURES";
import { DOG_SKELETON_SITES } from "./DOG_SKELETON_SITES";
import { ofQuadrupedBarrel } from "./ofQuadrupedBarrel";

/** The lateral inset of a track built at a construction inset. */
function inset(track: AutoMovieArchetypeQuadrupedBody.ITrack): number {
  assert.ok("inset" in track, "a track at a construction inset");
  return track.inset;
}

const COHORTS = ["pet", "show", "sled"] as const;

describe("buildDogBody", (): void => {
  test("scales the source neutral limbs to each cohort's supported shoulder and hip", (): void => {
    // In the dm_control dog.xml zero pose, the glenoid is at z = 0.42522 m
    // and the dorsal withers at 0.5726 m. The pelvis sits 0.1304 of that
    // withers height below the dorsal tail base.
    const shoulder: number = 0.42522 / 0.5726;
    for (const cohort of COHORTS) {
      const m = DOG_BODY_MEASURES[cohort];
      const body: AutoMovieArchetypeQuadrupedBody.IBody = buildDogBody(cohort);
      for (const [side, height] of [
        ["fore", shoulder],
        ["hind", m.tailBase / m.withers - 0.1304],
      ] as const) {
        const angles: number[] = body.stance[side].map(
          (degrees: number): number => (degrees * Math.PI) / 180,
        );
        const down: number = body.lengths[side].reduce(
          (sum: number, length: number, index: number): number =>
            sum + length * Math.cos(angles[index]!),
          0,
        );
        const clearance: number = body.bones.pastern * Math.abs(Math.sin(angles[3]!));
        const tolerance: number = side === "fore" ? 5e-5 : 1e-12;
        assert.ok(Math.abs(down + clearance - height) < tolerance, `${cohort}/${side}`);
      }
      assert.ok(Math.abs(body.back + body.withers - 1) < 1e-15, cohort);
    }
  });

  test("keeps the dm_control zero pose's sagittal directions and segment ratios", (): void => {
    // Projected sagittal measurements from f71c077d23's left upper_arm_L
    // and upper_leg_L chains. Right and left share a sagittal layout.
    const observations = {
      fore: { angles: [-19.02561, 0.90460, 18.43495, 39.80557], ratios: [1, 1.23892, 0.41235, 0.20369] },
      hind: { angles: [-7.85323, -52.34310, -7.14936, 38.23383], ratios: [1, 1.34209, 0.71690, 0.24918] },
    } as const;
    for (const cohort of COHORTS) {
      const body: AutoMovieArchetypeQuadrupedBody.IBody = buildDogBody(cohort);
      for (const side of ["fore", "hind"] as const)
        for (const index of [0, 1, 2, 3] as const) {
          assert.ok(Math.abs(body.stance[side][index] - observations[side].angles[index]) < 5e-6, `${cohort}/${side}/${index} angle`);
          assert.ok(Math.abs(body.lengths[side][index] / body.lengths[side][0] - observations[side].ratios[index]) < 5e-6, `${cohort}/${side}/${index} ratio`);
        }
    }
  });

  test("preserves the measured neck, forefoot, chest track and tail-base landmarks", (): void => {
    for (const cohort of COHORTS) {
      const m = DOG_BODY_MEASURES[cohort];
      const body = buildDogBody(cohort);
      const radius: number = m.foreCircumference / (2 * Math.PI * m.withers);
      assert.ok(Math.abs(body.tail.radius - radius) < 1e-15, cohort);
      for (const bone of [body.bones.upperLimb, body.bones.lowerLimb, body.bones.cannon, body.bones.pastern])
        assert.ok(Math.abs(bone - radius) < 1e-15, cohort);
      assert.ok(
        Math.abs(body.neck.radius - m.neck / (2 * Math.PI) / m.withers) < 1e-15,
        cohort,
      );
      const barrel = ofQuadrupedBarrel(m.girth / 100, 9 / 11);
      assert.ok(Math.abs(barrel.halfWidth - inset(body.track) - m.chestWidth / 200) < 1e-15, cohort);
      assert.ok(Math.abs(body.tail.dock * barrel.halfDepth - DOG_SKELETON_SITES.hipDrop * m.withers / 100) < 1e-15, cohort);
    }
  });
});
