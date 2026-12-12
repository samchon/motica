import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { isPerformer } from "../../bearing/isPerformer";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import { mean } from "./mean";

/**
 * Bind the actual carrier rather than a composite transform. A blocked
 * articulation can still show a deck at its reachable position.
 */
export function prepareRideSite(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRide<string>,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> {
  type IBinding = ReturnType<typeof readHumanPropBinding> | undefined;
  type Site = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  type ISample = ReturnType<Site>;

  function bind(target: IAutoMovieMotionFrameTargetSite): IBinding {
    const entity: string | undefined = target.entity;
    if (entity === undefined || entity === context.subject || isPerformer(context, entity))
      return undefined;
    return readHumanPropBinding(context, entity);
  }

  function single(target: IAutoMovieMotionFrameTargetSite, binding: IBinding): Site {
    if (binding !== undefined && !binding.success) return (): ISample => binding;
    const read: Site | undefined = binding?.value.prepareSite?.(target.site);
    if (read === undefined) return prepareHumanFrame(context, target)().at;
    return (t: number): ISample => read(context.offset + t);
  }

  if (props.feet === undefined) return single(props.site, bind(props.site));
  const { left, right }: IAutoMovieMotionHumanBase.IFeet = props.feet;
  const first: IBinding = bind(left);
  const shared: boolean = left.entity === right.entity;
  if (shared && first !== undefined) {
    if (!first.success) return (): ISample => first;
    const pair: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>> | undefined =
      first.value.prepareSites?.([left.site, right.site]);
    if (pair !== undefined)
      return (t: number): ISample => {
        const sample: ReturnType<typeof pair> = pair(context.offset + t);
        if (sample.success) return { ...sample, value: mean(sample.value) };
        return { ...sample, value: sample.value === null ? null : mean(sample.value) };
      };
  }
  const footLeft: Site = single(left, first);
  const footRight: Site = single(right, shared ? first : bind(right));
  return (t: number): ISample => {
    const a: ISample = footLeft(t);
    const b: ISample = footRight(t);
    if (!a.success || !b.success)
      return withContactWarnings({
        success: false,
        value: a.value === null || b.value === null ? null : mean([a.value, b.value]),
        errors: [...(a.success ? [] : a.errors), ...(b.success ? [] : b.errors)],
      }, a, b);
    return withContactWarnings({ success: true, value: mean([a.value, b.value]) }, a, b);
  };
}
