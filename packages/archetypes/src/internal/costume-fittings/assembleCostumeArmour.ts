import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import type { AssembleCostumeArmourModel } from "./AssembleCostumeArmourModel";
import type { AssembleCostumeArmourSlot } from "./AssembleCostumeArmourSlot";
import { COSTUME_ARMOUR_PIECES } from "./COSTUME_ARMOUR_PIECES";
import { COSTUME_ARMOUR_SLOTS } from "./COSTUME_ARMOUR_SLOTS";
import type { IAssembleCostumeArmourParams } from "./IAssembleCostumeArmourParams";
import type { IAssembleCostumeArmourPiece } from "./IAssembleCostumeArmourPiece";
import { fittedCostumeArmour } from "./fittedCostumeArmour";
import { invertCostumeArmour } from "./invertCostumeArmour";
import { refuseCostumeArmour } from "./refuseCostumeArmour";
import { restFrameCostumeArmour } from "./restFrameCostumeArmour";
import { rigidCostumeArmour } from "./rigidCostumeArmour";
import { segmentCostumeArmour } from "./segmentCostumeArmour";

/**
 * Bind separate digital costume pieces to one performer's named bones.
 *
 * Each piece remains its own model. Its `wear` socket, the centre of the body
 * part it covers, is placed on that part's centre on the wearer's T-pose rest
 * with `+Y` up the segment and `+Z` toward the body's front. The binding is
 * that placement expressed in the slot bone's rest frame, so the piece rides
 * the bone through every pose:
 *
 * - A forearm or shank piece centres between the slot joint and the next joint
 *   down the limb (elbow and wrist, knee and ankle), `+Y` toward the upper
 *   joint;
 * - A gauntlet centres half the measured hand length from the wrist toward the
 *   middle finger's base, `+Y` toward the wrist; its fingers and its thumb,
 *   each its own model (`IRecord.segments`), ride the middle finger's and the
 *   thumb's proximal bones, so they close with the hand;
 * - A helmet centres midway between the head joint and the vertex at stature;
 * - A cuirass or mail shirt hangs from the shoulder height, its centre half its
 *   shell's height below it, over the chest joint.
 *
 * @param params The performer id and body, and up to one distinct costume
 *   model per slot.
 * @returns The admitted models and worn bindings, with findings for any
 * pieces that could not be fitted or bound.
 */
export function assembleCostumeArmour(
  params: IAssembleCostumeArmourParams,
): IAutoMovieResult<
  readonly IAssembleCostumeArmourPiece[],
  IAutoMovieArchetypeError,
  readonly IAssembleCostumeArmourPiece[] | null
> {
  const errors: IAutoMovieArchetypeError[] = [];
  if (params.subject.trim().length === 0)
    errors.push(refuseCostumeArmour(
      "subject",
      params.subject,
      "name the performer who wears the costume",
    ));
  const entries: [string, AssembleCostumeArmourModel][] = Object.entries(
    params.pieces,
  );
  if (entries.length === 0)
    errors.push(refuseCostumeArmour("pieces", "empty", "supply at least one costume piece"));
  if (errors.length !== 0) return { success: false, value: null, errors };

  const value: IAssembleCostumeArmourPiece[] = [];
  const ids: Set<string> = new Set();
  for (const [name, model] of entries) {
    // Object.entries widens the record's Slot keys to strings; each is a slot.
    const bone: AssembleCostumeArmourSlot = COSTUME_ARMOUR_SLOTS.find(
      (slot: AssembleCostumeArmourSlot): boolean => slot === name,
    )!;
    const kind: AutoMovieArchetypeArmour.Kind | undefined = COSTUME_ARMOUR_PIECES[
      bone
    ].find((piece: AutoMovieArchetypeArmour.Kind): boolean => piece === model.name);
    if (model.archetype !== "armour" || kind === undefined) {
      errors.push(refuseCostumeArmour(
        "slot",
        bone,
        "supply a generated costume piece for this bone",
      ));
      continue;
    }
    const fitted = fittedCostumeArmour(
      kind,
      model,
      params.body.measure,
    );
    if (!fitted.success) {
      errors.push(...fitted.errors);
      continue;
    }
    const record: AutoMovieArchetypeArmour.IRecord = fitted.value;
    const wear: IAutoMovieAffordance | undefined = model.affordances.find((affordance) => affordance.id === "wear");
    const covered = segmentCostumeArmour(bone, params.body, record);
    if (wear === undefined)
      errors.push(refuseCostumeArmour("wear", model.id, "supply a piece with its fitted wear socket"));
    if (!covered.success) errors.push(...covered.errors);
    if (wear === undefined || !covered.success) continue;
    // A piece split by bones is worn as its segments, each on its own bone.
    const segments: readonly AutoMovieArchetypeArmour.ISegment[] =
      record.segments.length === 0 ? [{ bone: null, model }] : record.segments;
    const side: AutoMovieHumanSide = bone.startsWith("left") ? "left" : "right";
    const inverseWear: IAutoMovieTransform = invertCostumeArmour(wear.frame);
    for (const segment of segments) {
      const id: string = segment.model.id;
      if (ids.has(id) || id === params.subject) {
        errors.push(refuseCostumeArmour(
          "id",
          id,
          "give every piece and its performer a distinct scene id",
        ));
        continue;
      }
      const rides: AutoMovieHumanoidBone =
        segment.bone === null ? bone : `${side}${segment.bone}`;
      const frame = restFrameCostumeArmour(params.body, rides);
      if (!frame.success) {
        errors.push(...frame.errors);
        continue;
      }
      ids.add(id);
      value.push({
        model: segment.model,
        worn: {
          subject: params.subject,
          bone: rides,
          offset: rigidCostumeArmour(
            AutoMovieArchetypeFrame.compose(
              AutoMovieArchetypeFrame.compose(invertCostumeArmour(frame.value), covered.value),
              inverseWear,
            ),
          ),
        },
      });
    }
  }
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: value.length === 0 ? null : value, errors };
}
