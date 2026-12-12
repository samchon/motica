import { AutoMovieEngineViolationCollector } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieConstraintViolation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Admit a forest of initial rigid prop mounts before reading their frames.
 *
 * Preserve independent placements and valid mount edges when an authored
 * carrier, cycle, authority, socket or offset prevents one mount.
 */
export function validateInitialPropMounts(
  props: readonly IAutoMovieMotionHumanProp[],
): IAutoMovieResult<readonly IAutoMovieMotionHumanProp[], IAutoMovieMotionError> {
  if (!props.some(({ mounted }): boolean => mounted !== undefined))
    return { success: true, value: props };
  const errors: IAutoMovieMotionError[] = [];
  const index: Map<string, number> = new Map(
    props.map(({ subject }, i): [string, number] => [subject, i]),
  );
  const parents: number[] = props.map(({ subject, mounted }): number => {
    if (mounted === undefined) return -1;
    const parent: number | undefined = index.get(mounted.prop);
    if (parent !== undefined) return parent;
    errors.push(toHumanMotionError({
      kind: "participant",
      axis: `props.${subject}.mounted.prop`,
      value: mounted.prop,
      reason: `no prop is named ${mounted.prop}`,
      fix: "name a prop declared in this performance",
    }));
    return -1;
  });
  // One marks the current traversal, and two marks a chain already admitted.
  const traced: Uint8Array = new Uint8Array(props.length);
  for (let first: number = 0; first < props.length; ++first) {
    const path: number[] = [];
    let place: number = first;
    while (place >= 0 && traced[place] !== 2) {
      const prop: IAutoMovieMotionHumanProp = props[place]!;
      if (traced[place] === 1) {
        errors.push(toHumanMotionError({
          kind: "parameter",
          axis: `props.${prop.subject}.mounted`,
          value: [...path, place].map(
            (i: number): string => props[i]!.subject,
          ),
          reason: `initial mounts return to ${prop.subject}`,
          fix: "break the chain at a prop with an independent placement",
        }));
        parents[place] = -1;
        break;
      }
      traced[place] = 1;
      path.push(place);
      place = parents[place]!;
    }
    for (const slot of path) traced[slot] = 2;
  }

  const value: readonly IAutoMovieMotionHumanProp[] = props.map((prop, i): IAutoMovieMotionHumanProp => {
    const mount: IAutoMovieMotionHumanProp.IMounted | undefined = prop.mounted;
    if (mount === undefined) return prop;
    const parent = props[parents[i]!];
    if (parent !== undefined) {
      const admission = admit(prop, mount, parent);
      if (admission === null) return prop;
      errors.push(admission);
    }
    const { mounted: _omitted, ...placed } = prop;
    return placed;
  });
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };

  function admit(
    prop: IAutoMovieMotionHumanProp,
    mount: IAutoMovieMotionHumanProp.IMounted,
    parent: IAutoMovieMotionHumanProp,
  ): IAutoMovieMotionError | null {
    const axis: string = `props.${prop.subject}.mounted`;
    if (
      prop.worn !== undefined ||
      prop.motion !== undefined ||
      prop.fixed === true ||
      prop.soft !== undefined
    )
      return toHumanMotionError({
        kind: "parameter",
        axis,
        value: mount,
        reason: `${prop.subject} must be rigid and have one initial placement authority`,
        fix: "use either the socket mount or the conflicting prop declaration",
      });

    if (
      !parent.affordances?.some(
        (point: IAutoMovieAffordance): boolean => point.id === mount.point,
      )
    )
      return toHumanMotionError({
        kind: "affordance",
        axis: `${axis}.point`,
        value: mount.point,
        reason: `${parent.subject} does not declare an affordance named ${mount.point}`,
        fix: "name a declared affordance on the supporting prop",
      });

    const frame: IAutoMovieRigidTransform = mount.offset;
    const admission: AutoMovieEngineViolationCollector =
      new AutoMovieEngineViolationCollector();
    admission.unitQuaternion(
      `${axis}.offset.rotation`,
      frame.rotation,
      "rotation",
    );
    if (admission.items.length !== 0)
      return toHumanMotionError({
        kind: "parameter",
        axis: `${axis}.offset`,
        value: frame,
        reason: admission.items
          .map((item: IAutoMovieConstraintViolation): string => item.expected)
          .join(", "),
        fix: "give an offset position and a unit rotation",
      });
    return null;
  }
}
