import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { DOG_BODY_MEASURES } from "./DOG_BODY_MEASURES";
import { DOG_SKELETON_SITES } from "./DOG_SKELETON_SITES";
import { DOG_ZERO_SEGMENTS } from "./DOG_ZERO_SEGMENTS";
import type { DogCohort } from "./DogCohort";
import type { IDogBodyMeasures } from "./IDogBodyMeasures";
import type { IDogSkeletonSites } from "./IDogSkeletonSites";
import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";
import type { QuadrupedProportionsLimbValues } from "./QuadrupedProportionsLimbValues";
import { ofQuadrupedBarrel } from "./ofQuadrupedBarrel";

/**
 * A coarse Husky control rig from one whole morphometric cohort mean.
 *
 * Huson, Srikanth and Ellis 2025, Genes 16:1355, Table 1 provides the separate
 * pet, show and sled cohorts' external measures, not skeletal lengths.
 * Project the dm_control dog's neutral segments into the sagittal plane so
 * their proportions and joint angles use the same baseline as the rig's
 * ranges. Scale each projected limb to its cohort's shoulder or hip height
 * after accounting for the terminal cylinder's sole clearance. The barrel
 * uses the source torso ellipsoid's width-to-depth ratio at measured girth.
 * @param cohort The complete measured cohort, never a blend of its traits.
 * @returns Its coarse control proportions; no anatomical or visual validation
 * is claimed.
 */
export function buildDogBody(
  cohort: DogCohort,
): AutoMovieArchetypeQuadrupedBody.IBody {
  const m: Readonly<IDogBodyMeasures> = DOG_BODY_MEASURES[cohort];
  const s: Readonly<IDogSkeletonSites> = DOG_SKELETON_SITES;
  const h: number = m.withers;
  // dm_control's collision_torso ellipsoid has lateral and vertical semi-axes 0.09 and 0.11 m.
  const section: number = 0.09 / 0.11;
  const barrel: IQuadrupedBarrelSection = ofQuadrupedBarrel(m.girth, section);
  const neck: number = m.neck / (2 * Math.PI);
  const radius: number = m.foreCircumference / (2 * Math.PI * h);
  const back: number = m.tailBase / h;
  const trunk: number = m.body / h + s.shoulderAhead + s.hipBehind;
  const fore: IDogLimbProportions = limb("leftFore", 1 - s.shoulderDrop);
  const hind: IDogLimbProportions = limb("leftHind", back - s.hipDrop);
  return {
    lengths: {
      fore: fore.lengths,
      hind: hind.lengths,
      trunk,
    },
    stance: { fore: fore.angles, hind: hind.angles },
    back,
    buttock: trunk + s.buttockBehind,
    withers: 1 - back,
    neck: { root: s.neckRoot, radius: neck / h },
    head: {
      poll: { rise: s.pollRise, ahead: s.pollAhead },
      nose: { drop: s.noseDrop, ahead: s.stopAhead + m.snout / h },
      radius: s.headRadius,
      mouth: 0,
    },
    // The tail's root at the measured tail-base height over the hip, up and back from the rump's centre.
    tail: {
      radius,
      drop: 0,
      back: m.tail / h,
      dock: (s.hipDrop * h) / barrel.halfDepth,
    },
    bones: {
      upperLimb: radius,
      lowerLimb: radius,
      cannon: radius,
      pastern: radius,
    },
    section,
    track: {
      inset:
        (barrel.halfWidth - m.chestWidth / 2) *
        AutoMovieArchetypeUnits.CENTIMETRE,
    },
    colors: { coat: "#8a8c90", tail: "#d5d6d8" },
  };

  /** Project one neutral limb and scale it to the cohort's standing height. */
  function limb(
    side: "leftFore" | "leftHind",
    height: number,
  ): IDogLimbProportions {
    const [upperId, lowerId, cannonId, digitId] =
      AutoMovieArchetypeQuadrupedBody.BONES[side];
    const upper: IAutoMovieVector3 = DOG_ZERO_SEGMENTS[upperId]!;
    const lower: IAutoMovieVector3 = DOG_ZERO_SEGMENTS[lowerId]!;
    const cannon: IAutoMovieVector3 = DOG_ZERO_SEGMENTS[cannonId]!;
    const digit: IAutoMovieVector3 = DOG_ZERO_SEGMENTS[digitId]!;
    const upperAngle: number = Math.atan2(upper.x, -upper.z);
    const lowerAngle: number = Math.atan2(lower.x, -lower.z);
    const cannonAngle: number = Math.atan2(cannon.x, -cannon.z);
    const digitAngle: number = Math.atan2(digit.x, -digit.z);
    const scale: number =
      (height - radius * Math.abs(Math.sin(digitAngle))) /
      -(upper.z + lower.z + cannon.z + digit.z);
    return {
      lengths: [
        scale * Math.hypot(upper.x, upper.z),
        scale * Math.hypot(lower.x, lower.z),
        scale * Math.hypot(cannon.x, cannon.z),
        scale * Math.hypot(digit.x, digit.z),
      ],
      angles: [
        upperAngle / AutoMovieArchetypeUnits.DEGREE,
        lowerAngle / AutoMovieArchetypeUnits.DEGREE,
        cannonAngle / AutoMovieArchetypeUnits.DEGREE,
        digitAngle / AutoMovieArchetypeUnits.DEGREE,
      ],
    };
  }
}

/** The calculated fractions of withers height and sagittal angles of one limb. */
interface IDogLimbProportions {
  lengths: QuadrupedProportionsLimbValues;
  angles: QuadrupedProportionsLimbValues;
}
