import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieQuaternion,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanRest,
} from "@automovie/interface";

import { ZERO } from "../reference-frames/ZERO";
import { REVERSED } from "./REVERSED";
import { TOWARD_MINUS_X } from "./TOWARD_MINUS_X";

/**
 * One hand's rest goal on the performer's own body: the hand surface laid on
 * the place, its fingers turned along the place's frame where the place names
 * their direction. Frames are the own-body sites, segments and places of
 * `IAutoMovieMotionFrameTarget`, each with +Y the skin's outward normal; a laid
 * hand's fingers run along its goal frame's +Z, and the frames used here all
 * have +X toward the body's left.
 *
 * - `side`: no goal.
 * - `pocket`: the palm on the same side's front pocket region; the region's +Z
 *   runs down the thigh, so the fingers point down.
 * - `hip`: the palm on the hip region, the side of the pelvis facing out and
 *   up over the iliac crest, fingers forward and turned down from the crest
 *   by `drop`, thumb back round the waist, elbow out (akimbo).
 * - `crossed`: each palm on the front of the other upper arm, fingers round
 *   its outside, the right forearm over and in front of the left, at the
 *   place `AutoMovieMotionHumanBend.crossed` sets with both upper arms, stated on the chest so
 *   neither hand waits on the other arm.
 * - `claspedFront`: the named `clasp` place, the right palm on the back of the
 *   left hand.
 * - `claspedBehind`: parade rest; the back of the left hand on the lower back,
 *   fingers across toward the right, and the back of the right hand in the
 *   left palm, its fingers across toward the left.
 * - `behindHead`: the named `behindHead` place, fingers along its +Z, toward
 *   the midline and up, the fingertips meeting there.
 * - `chinRest`: the top of the fist under the chin; with both hands, the
 *   named `chinOnFists` place, the fists stacked.
 * - `elbowSupport`: the palm under the point of the other elbow, while that
 *   hand is at `chinRest`.
 * Parameter side: The hand.
 * Parameter place: The hand's place.
 * Parameter otherPlace: The other hand's place.
 * Parameter drop: The akimbo hand's turn of its fingers down from forward,
 * degrees: laid along the crest unturned, the thumb's base sinks past the
 * skin into the pelvis.
 * Parameter crossed: The crossed arms' places, set once for both hands; given
 * when the hands are crossed.
 * Returns: The goal, or nothing for a hand left at its side.
 */
export function restGoal(
  side: AutoMovieHumanSide,
  place: IAutoMovieMotionHumanRest.Place,
  otherPlace: IAutoMovieMotionHumanRest.Place,
  drop: number,
  crossed:
    | Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanBend.ICrossedArm>>
    | undefined,
): IAutoMovieMotionHumanEffectorGoal | undefined {
  const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const palm: IAutoMovieMotionHumanEffectorGoal["effector"] = {
    type: "hand",
    side,
    surface: "palm",
  };
  switch (place) {
    case "side":
      return undefined;
    case "pocket":
      return {
        effector: palm,
        target: { type: "site", site: `pocketFront${suffix}` },
      };
    case "hip":
      // The hip region faces out and up over the iliac crest, its +Z forward
      // along it and its +X up on the right side and down on the left, the
      // two regions mirroring each other. The fingers turn down from the
      // crest by `drop` about the region's normal.
      return {
        effector: palm,
        target: { type: "site", site: `hip${suffix}` },
        align: "contact",
        offset: {
          position: ZERO,
          rotation: ABOUT_NORMAL(side === "right" ? -drop : drop),
        },
      };
    case "crossed":
      return {
        effector: palm,
        target: crossed![side].palm,
        align: "contact",
      };
    case "claspedFront":
      return {
        effector: palm,
        target: { type: "place", name: "clasp", side },
        align: "contact",
      };
    case "claspedBehind":
      return side === "left"
        ? {
            effector: { type: "hand", side, surface: "handBack" },
            target: { type: "site", site: "lowerBack" },
            offset: { position: ZERO, rotation: TOWARD_MINUS_X },
          }
        : {
            effector: { type: "hand", side, surface: "handBack" },
            target: { type: "site", site: "palmLeft" },
            offset: { position: ZERO, rotation: REVERSED },
          };
    case "behindHead":
      return {
        effector: palm,
        target: { type: "place", name: "behindHead", side },
        align: "contact",
      };
    case "chinRest":
      return {
        effector: { type: "hand", side, surface: "fist" },
        target:
          otherPlace === "chinRest"
            ? { type: "place", name: "chinOnFists", side }
            : { type: "site", site: "chin" },
        align: "contact",
      };
    case "elbowSupport":
      return {
        effector: palm,
        target: {
          type: "site",
          site: side === "left" ? "elbowRight" : "elbowLeft",
        },
        align: "contact",
      };
  }
}

/**
 * A turn about a contact frame's outward normal (+Y), right-handed, by
 * degrees.
 */
const ABOUT_NORMAL: (degrees: number) => IAutoMovieQuaternion =
  AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
