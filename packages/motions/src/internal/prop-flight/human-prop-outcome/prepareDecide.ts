import type {
  IAutoMovieBody,
  IAutoMovieBodyContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
} from "@automovie/interface";

import { radius as humanPropOutcomeRadius } from "./radius";
import { rebound as humanPropOutcomeRebound } from "./rebound";

/**
 * What a contact does by the body's data: stick, pass, bounce or roll, or
 * nothing, so it stays where it struck.
 * Parameter prop: The flying prop.
 * Returns: The reader of the engine's outcome, undefined for a contact that
 * stays, or findings for invalid rebound material.
 */
export function prepareDecide(
  prop: IAutoMovieMotionHumanProp,
  size: number | undefined = humanPropOutcomeRadius(prop),
): (
  struck: IAutoMovieMotionHumanPropFlight.IStruck,
  filmTime?: number,
) => ReturnType<typeof humanPropOutcomeRebound> {
  const body: IAutoMovieBody | undefined = prop.body;
  if (body === undefined) return (): ReturnType<typeof humanPropOutcomeRebound> => ({ success: true, value: undefined });
  const contact: IAutoMovieBodyContact | undefined =
    body.contact ?? undefined;
  const embed: number | undefined = contact?.embed;
  return (
    struck: IAutoMovieMotionHumanPropFlight.IStruck,
    filmTime?: number,
  ): ReturnType<typeof humanPropOutcomeRebound> =>
    embed === undefined
      ? humanPropOutcomeRebound(prop, body, contact, size, struck, filmTime)
      : { success: true, value: { kind: "stick", depth: embed } };
}
