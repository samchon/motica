import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksGripWindow } from "../../scene/IAutoMovieRenderSelectPlacedChecksGripWindow";
import type { IAutoMovieRenderSelectPlacedChecksProps } from "../../scene/IAutoMovieRenderSelectPlacedChecksProps";
import type { IAutoMovieRenderSelectPlacedChecksSupportPhase } from "../../scene/IAutoMovieRenderSelectPlacedChecksSupportPhase";
import { bindContactAllowance } from "./bindContactAllowance";
import { windowContains } from "./windowContains";

/** Read contact ownership at a placed collision instant without evaluating obligations. */
export function selectPlacedContactRoles(
  props: Pick<IAutoMovieRenderSelectPlacedChecksProps, "scene" | "supports" | "grips">,
  seconds: number,
): IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance[] {
  const roles: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance[] = [];
  for (const { phases } of props.supports ?? []) {
    const phase: IAutoMovieRenderSelectPlacedChecksSupportPhase | undefined =
      phases.find((entry) => windowContains(entry, seconds));
    if (phase === undefined) continue;
    const role: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance | undefined =
      bindContactAllowance(props.scene, phase, [phase.socket, phase.support]);
    if (role !== undefined) roles.push(role);
  }
  for (const { windows } of props.grips ?? []) {
    const window: IAutoMovieRenderSelectPlacedChecksGripWindow | undefined =
      windows.find((entry) => windowContains(entry, seconds));
    if (window === undefined) continue;
    const role: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance | undefined =
      bindContactAllowance(props.scene, window, [window.hand, window.prop]);
    if (role !== undefined) roles.push(role);
  }
  return roles;
}
