import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanManipulate,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "../device-touch/human-typing-passage/TRAVEL";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Place authored contact sites and retain the prefix before an unknown site. */
export function prepareManipulateSiteContacts(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanManipulate.IParams>,
  reader: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<
  readonly IAutoMovieMotionHumanManipulate.IContactAt[],
  IAutoMovieMotionError
> {
  const frame: IAutoMovieRigidTransform = reader.frame(context.offset);
  const affordances: readonly IAutoMovieAffordance[] = reader.prop.affordances ?? [];
  const value: IAutoMovieMotionHumanManipulate.IContactAt[] = [];
  for (const contact of context.params.contacts ?? []) {
    const affordance: IAutoMovieAffordance | undefined = affordances.find(
      (candidate: IAutoMovieAffordance): boolean => candidate.id === contact.site,
    );
    if (affordance === undefined)
      return {
        success: false,
        value,
        errors: [toHumanMotionError({
          kind: "affordance",
          axis: "contacts.site",
          value: contact.site,
          feasible: {
            kind: "alternatives",
            values: affordances.map((candidate: IAutoMovieAffordance): string => candidate.id),
          },
          reason: `${reader.prop.subject} has no site ${contact.site}`,
          fix: "press one of the prop's affordances",
        }, context.offset)],
      };
    const digit: IAutoMovieMotionHumanManipulate.IContact["digit"] =
      contact.digit ?? context.params.digit;
    value.push({
      ...contact,
      ...(digit === undefined ? {} : { digit }),
      point: AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, affordance.frame.translation),
      ),
      normal: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.multiply(frame.rotation, affordance.frame.rotation),
        { x: 0, y: 1, z: 0 },
      ),
      depth: contact.depth ?? affordance.travel ?? HUMAN_TYPING_PASSAGE_TRAVEL,
    });
  }
  return { success: true, value };
}
