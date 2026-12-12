import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksGripWindow } from "../../scene/IAutoMovieRenderSelectPlacedChecksGripWindow";
import type { IAutoMovieRenderSelectPlacedChecksProps } from "../../scene/IAutoMovieRenderSelectPlacedChecksProps";
import type { IAutoMovieRenderSelectPlacedChecksSupportPhase } from "../../scene/IAutoMovieRenderSelectPlacedChecksSupportPhase";
import type { IScheduleEntry } from "./IScheduleEntry";
import { PLACED_CONTACT_ROLES } from "./PLACED_CONTACT_ROLES";
import { bindContactAllowance } from "./bindContactAllowance";
import { envelope } from "./envelope";
import { holderOf } from "./holderOf";
import { readGripExpected } from "./readGripExpected";
import { trackChecks } from "./trackChecks";
import { windowContains } from "./windowContains";

/**
 * Select check windows and continuity at the current placement.
 *
 * Use both shot clocks across the previous output boundary. Leave invalid
 * endpoint records to their own check. Selection does not depend on read order.
 */
export function selectPlacedChecks(
  props: IAutoMovieRenderSelectPlacedChecksProps,
): IAutoMovieRenderObservePlacedSceneCheck[] {
  const seconds: number = props.time.filmTime;
  const checks: IAutoMovieRenderObservePlacedSceneCheck[] = [];
  for (const support of props.supports ?? []) {
    const index: number = support.phases.findIndex(
      (phase: IAutoMovieRenderSelectPlacedChecksSupportPhase): boolean =>
        windowContains(phase, seconds),
    );
    const phase: IAutoMovieRenderSelectPlacedChecksSupportPhase | undefined =
      support.phases[index];
    if (phase === undefined) continue;
    const contactAllowance: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance | undefined =
      bindContactAllowance(props.scene, phase, [phase.socket, phase.support]);
    checks.push({
      ...envelope(support, seconds),
      ...(contactAllowance === undefined ? {} : { contactAllowance }),
      input: {
        kind: "scene-support",
        path: `${support.path}.phases[${index}]`,
        maxGap: support.maxGap,
        maxSlip: support.maxSlip,
        sample: {
          socket: phase.socket,
          support: phase.support,
          anchor: phase.anchor,
        },
      },
    });
  }
  for (const grip of props.grips ?? []) {
    const index: number = grip.windows.findIndex(
      (window: IAutoMovieRenderSelectPlacedChecksGripWindow): boolean =>
        windowContains(window, seconds),
    );
    const window: IAutoMovieRenderSelectPlacedChecksGripWindow | undefined =
      grip.windows[index];
    if (window === undefined) continue;
    const contactAllowance: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance | undefined =
      bindContactAllowance(props.scene, window, [window.hand, window.prop]);
    checks.push({
      ...envelope(grip, seconds),
      ...(contactAllowance === undefined ? {} : { contactAllowance }),
      input: {
        kind: "scene-grip",
        path: `${grip.path}.windows[${index}]`,
        maxDistance: grip.maxDistance,
        maxAngle: grip.maxAngle,
        sample: {
          hand: window.hand,
          prop: window.prop,
          expected: readGripExpected(window.expected, seconds),
        },
      },
    });
  }
  for (const custody of props.custody ?? []) {
    const entry: IScheduleEntry | undefined = custody.schedule.reduce<
      IScheduleEntry | undefined
    >(
      (current: IScheduleEntry | undefined, next: IScheduleEntry) =>
        next.from <= seconds &&
        (current === undefined || next.from >= current.from)
          ? next
          : current,
      undefined,
    );
    if (entry === undefined) continue;
    const holder: string | null | undefined = holderOf(props.scene, custody);
    checks.push({
      ...envelope(custody, seconds),
      input: {
        kind: "custody",
        path: custody.path,
        allowed: [entry.holder],
        ...(holder === undefined ? {} : { holder }),
      },
    });
  }
  if (props.continuity !== undefined)
    for (const track of props.continuity.tracks)
      checks.push(...trackChecks(props, props.continuity, track));
  if ((props.supports?.length ?? 0) > 0 || (props.grips?.length ?? 0) > 0)
    PLACED_CONTACT_ROLES.set(checks, props);
  return checks;
}
