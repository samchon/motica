import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionTargetPerson,
} from "@automovie/interface";

import { prepareTouchPartnerRest } from "../partner-contact/prepareTouchPartnerRest";

/** The partner's placed obstacles and the region a hand can rest on. */
export function prepareHumanReachPartnerClearance(
  context: IAutoMovieMotionHumanActionContext,
  partner: IAutoMovieMotionHumanPerformerReader,
  region: IAutoMovieMotionTargetPerson["region"],
): (t: number) => ReturnType<ReturnType<ReturnType<typeof prepareTouchPartnerRest>>> {
  const read: ReturnType<typeof partner.prepareBones> = partner.prepareBones(partner.body.colliders.bones);
  const place: ReturnType<typeof prepareTouchPartnerRest> = prepareTouchPartnerRest(
    partner.body,
    partner.body.colliders.bones,
    region,
    context.body.measure.hand,
  );
  return (t: number): ReturnType<ReturnType<typeof place>> =>
    place(read(context.offset + t))();
}
