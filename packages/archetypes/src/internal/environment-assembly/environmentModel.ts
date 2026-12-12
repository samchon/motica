import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModel,
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieModel,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { placeEnvironmentSpace } from "./placeEnvironmentSpace";
import { environmentFrameError } from "./environmentFrameError";

/**
 * Offer a supplied model as a reusable environment module.
 *
 * @param input Model and optional locally authored anchors, support and prop
 *   facts.
 * @returns A definition that places those records in the scope and frame
 *   assigned by the composer.
 */
export function environmentModel(
  input: IAutoMovieEnvironmentModel,
): IAutoMovieEnvironmentItem["use"] {
  const localAnchors: [string, IAutoMovieTransform][] = Object.entries(input.anchors ?? {});
  const invalidAnchors: Map<string, string> = new Map();
  for (const [name, local] of localAnchors) {
    const error: string | undefined = environmentFrameError(local, `.anchors[${JSON.stringify(name)}]`);
    if (error !== undefined) invalidAnchors.set(name, error);
  }
  return ({
    id,
    frame,
  }: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult => {
    const model: IAutoMovieModel = { ...input.model, id };
    const errors: IAutoMovieError[] = [];
    const anchors: Array<readonly [string, IAutoMovieTransform]> = [];
    for (const [name, local] of localAnchors) {
      const error: string | undefined = invalidAnchors.get(name);
      if (error === undefined) anchors.push([name, AutoMovieArchetypeFrame.compose(frame, local)]);
      else errors.push(createArchetypeError({
        kind: "parameter",
        archetype: id,
        axis: `anchors.${name}`,
        value: local,
        reason: `${id}${error}`,
        fix: "Give the anchor a rigid, unit-scale frame.",
      }));
    }
    const placed = input.space === undefined ? undefined : placeEnvironmentSpace(id, input.space, frame);
    if (placed?.success === false) errors.push(...placed.errors);
    const space = placed?.value;
    const value = {
      models: [model],
      set: [
        {
          node: id,
          model: id,
          position: frame.translation,
          rotation: frame.rotation,
        },
      ],
      ...(anchors.length !== 0 ? { anchors: Object.fromEntries(anchors) } : {}),
      ...(space === null || space === undefined ? {} : { spaces: [space] }),
      ...(input.prop !== undefined
        ? { props: [{ ...input.prop, node: id, model }] }
        : {}),
    };
    return errors.length === 0
      ? { success: true, value, warnings: placed?.warnings }
      : { success: false, value, errors, warnings: placed?.warnings };
  };
}
