import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanObject,
  IAutoMovieResult,
} from "@automovie/interface";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Resolve the named admissible affordance in the current action context. */
export function readHumanObjectSite(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanObject.ISite,
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const prop: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop);
  if (!prop.success) return prop;
  const usable: IAutoMovieAffordance[] = (
    prop.value.prop.affordances ?? []
  ).filter(
    (affordance: IAutoMovieAffordance): boolean =>
      props.kinds === undefined || props.kinds.includes(affordance.kind),
  );
  const found: IAutoMovieAffordance | undefined = usable.find(
    (affordance: IAutoMovieAffordance): boolean =>
      affordance.id === props.site,
  );
  if (found !== undefined) return { ...prop, value: found };
  const what: string =
    props.kinds === undefined ? "site" : props.kinds.join(" or ");
  return refuseHumanMotion({
    kind: "affordance",
    performer: context.subject,
    axis: props.axis,
    value: props.site,
    feasible: {
      kind: "alternatives",
      values: usable.map(
        (affordance: IAutoMovieAffordance): string => affordance.id,
      ),
    },
    reason: `${props.prop} declares no ${what} "${props.site}"`,
    fix: `name a ${what} of ${props.prop}, or declare one on it`,
  }, context.offset);
}
