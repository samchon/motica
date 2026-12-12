import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  type AutoMovieEngineGroundImprint,
  AutoMovieEnginePlanarGeometry,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieEntity,
  IAutoMovieMotionLegged,
  IAutoMovieMotionLeggedMoved,
  IAutoMoviePlanarPoint,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionLegged } from "../../legged/AutoMovieMotionLegged";
import { finishImprintPreparation } from "../nonhuman-transport/imprint-refusal/finishImprintPreparation";
import { refuseImprintContact } from "../nonhuman-transport/imprint-refusal/refuseImprintContact";

/** Bind each selected imprint to its displayed footfall. */
export function prepareLeggedImprint<
  Gait extends string,
  Effector extends string,
  Link extends string,
>(
  props: AutoMovieMotionLegged.IImprint<Gait, Effector, Link>,
): ReturnType<typeof AutoMovieEngineGroundImprint.prepare> {
  const { movement, ground, material }: AutoMovieMotionLegged.IImprint<
    Gait,
    Effector,
    Link
  > = props;
  const { plan, footfalls }: IAutoMovieMotionLeggedMoved<Gait, Effector, Link> =
    movement;
  const contacts: (AutoMovieEngineGroundImprint.IContact & { index: number })[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const yielding: boolean = material.compliance > 0 && material.depth > 0;
  let reader: IAutoMovieEntity.IPrepared<Link, string> | undefined;
  let previous: number = -1;
  let posed: IAutoMovieEntity.IPosed<Link, string> | undefined;
  let time: number | undefined;
  for (const [row, { stance: index, load, outline }] of props.contacts.entries()) {
    const axis: string = `contacts[${row}]`;
    const stance: IAutoMovieMotionLegged.IStance<Effector> | undefined =
      footfalls.stances[index];
    if (
      stance === undefined ||
      index <= previous ||
      stance.start < plan.start ||
      stance.start >= plan.end
    ) {
      errors.push(refuseImprintContact(
        `${axis}.stance`,
        index,
        "Give distinct stances in index order with touchdown inside the movement.",
      ));
      continue;
    }
    previous = index;
    if (!Number.isFinite(load) || load < 0) {
      errors.push(refuseImprintContact(`${axis}.load`, load, "Use a finite nonnegative normal load."));
      continue;
    }
    if (yielding && load > 0) {
      if (time !== stance.start) {
        reader ??= AutoMovieEngineEntity.prepare(plan.entity);
        posed = reader.pose(plan.pose(stance.start));
        time = stance.start;
      }
      const sole: IAutoMovieVector3 =
        posed!.effectors[stance.effector]!.position;
      const height: number =
        ground.sample?.(sole.x, sole.z).height ?? ground.height(sole.x, sole.z);
      const gap: number = sole.y - height;
      if (Math.abs(gap) > AutoMovieEngineFilmTolerance.RIGID) {
        errors.push(refuseImprintContact(
          `${axis}.ground`,
          gap,
          "Use the movement's original ground.",
        ));
        continue;
      }
      if (
        !AutoMovieEnginePlanarGeometry.pointInPolygon(
          { x: sole.x, y: sole.z },
          outline.map(
            (point: IAutoMovieVector3): IAutoMoviePlanarPoint => ({
              x: point.x,
              y: point.z,
            }),
          ),
        )
      ) {
        errors.push(refuseImprintContact(
          `${axis}.outline`,
          index,
          "Enclose the displayed sole's contact point at touchdown.",
        ));
        continue;
      }
    }
    contacts.push({
      index: row,
      start: stance.start,
      end: Math.min(stance.end, plan.end),
      load,
      outline: () => outline,
    });
  }
  return finishImprintPreparation(ground, material, contacts, errors);
}
