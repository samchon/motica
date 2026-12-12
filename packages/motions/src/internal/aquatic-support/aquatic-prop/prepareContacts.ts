import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../../perform/AutoMovieMotionHumanObject";
import type { IContact as IAquaticPropContact } from "./IContact";
import type { IWanted as IAquaticPropWanted } from "./IWanted";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";

/**
 * Prepare the required named affordances of a carrier, read on the carrier's
 * clock. Each world placement composes the contact frame with the prop's
 * current world frame. The frame, the state and the articulation are read
 * once for the moment and shared by every contact. A planner that drives its
 * own articulation supplies those same writer values explicitly at a read, so
 * its endpoints also resolve while the plan is being placed.
 *
 * @param carrier The moving prop.
 * @param wanted The contacts, in the order the reader returns them.
 * @returns The contacts at a moment, in the order of `wanted`.
 */
export function prepareContacts(
  carrier: IAutoMovieMotionHumanPropReader,
  wanted: readonly IAquaticPropWanted[],
): (t: number, driven?: Readonly<Record<string, number>>) => IAutoMovieResult<IAquaticPropContact[], IAutoMovieMotionError | IAutoMovieArchetypeError, IAquaticPropContact[] | null> {
  const site: IAutoMovieMotionHumanProp["articulateSite"] =
    AutoMovieMotionHumanObject.articulateSite(carrier.prop);
  const resting: readonly IAutoMovieAffordance[] =
    carrier.prop.affordances ?? [];
  const slots: number[] = wanted.map(({ id }: IAquaticPropWanted): number =>
    resting.findIndex(
      (candidate: IAutoMovieAffordance): boolean => candidate.id === id,
    ),
  );
  const moves: (
    | ReturnType<NonNullable<typeof carrier.prop.point>>
    | undefined
  )[] = wanted.map(
    ({
      id,
    }: IAquaticPropWanted):
      | ReturnType<NonNullable<typeof carrier.prop.point>>
      | undefined => carrier.prop.point?.(id),
  );
  return (
    t: number,
    driven?: Readonly<Record<string, number>>,
  ): ReturnType<ReturnType<typeof prepareContacts>> => {
    const frame: IAutoMovieRigidTransform = carrier.frame(t);
    const state: Readonly<Record<string, number>> = carrier.state?.(t) ?? {};
    const articulated: boolean =
      Object.keys(state).length > 0 || driven !== undefined;
    const posed: Readonly<Record<string, number>> | undefined = articulated
      ? { ...state, ...driven }
      : undefined;
    // A projected contact needs only its own moving frame.
    const projected: (IAutoMovieAffordance | undefined)[] = wanted.map(
      ({ id, kind }: IAquaticPropWanted): IAutoMovieAffordance | undefined => {
        const found: IAutoMovieAffordance | undefined =
          posed === undefined
            ? undefined
            : site?.call(carrier.prop, id, posed);
        return found?.id === id && found.kind === kind ? found : undefined;
      },
    );
    // Read the full posed contacts once for an opaque provider or to
    // explain a refusal.
    const articulation: ReturnType<typeof readHumanObjectArticulation> | undefined =
      posed !== undefined && projected.includes(undefined) && carrier.prop.articulate !== undefined
        ? readHumanObjectArticulation(carrier.prop, posed)
        : undefined;
    const all: readonly IAutoMovieAffordance[] = articulation?.value.affordances ?? resting;
    const errors: (IAutoMovieMotionError | IAutoMovieArchetypeError)[] =
      articulation?.success === false ? [...articulation.errors] : [];
    const value: IAquaticPropContact[] = [];
    for (const [i, { id, kind }] of wanted.entries()) {
      const indexed: IAutoMovieAffordance | undefined = all[slots[i]!];
      const affordance: IAutoMovieAffordance | undefined = projected[i] ??
        (indexed?.id === id ? indexed : all.find((item: IAutoMovieAffordance): boolean => item.id === id));
      if (affordance?.kind !== kind) {
        errors.push(toHumanMotionError({
          kind: "affordance",
          axis: "support",
          value: `${carrier.prop.subject}.${id}`,
          feasible: {
            kind: "alternatives",
            values: all.filter((a) => a.kind === kind).map((a) => a.id),
          },
          reason: `this crew station requires a ${kind} contact at ${id}`,
          fix: "register a craft or prop with the named station contact",
        }, t));
        continue;
      }
      const placed: ReturnType<NonNullable<(typeof moves)[number]>> | undefined =
        articulated ? undefined : moves[i]?.(t, state);
      value.push({
        affordance,
        world: {
          translation:
            placed?.point ??
            AutoMovieEngineVector3.add(
              frame.position,
              AutoMovieEngineQuaternion.rotateVector(
                frame.rotation,
                affordance.frame.translation,
              ),
            ),
          rotation:
            placed?.rotation ??
            AutoMovieEngineQuaternion.multiply(
              frame.rotation,
              affordance.frame.rotation,
            ),
        },
      });
    }
    const warnings: readonly IAutoMovieArchetypeError[] = articulation?.warnings ?? [];
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value: value.length === 0 ? null : value, errors, warnings };
  };
}
