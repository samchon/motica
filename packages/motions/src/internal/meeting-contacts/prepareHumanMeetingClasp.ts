import type { IAutoMovieMotionHumanMeeting } from "@automovie/interface";

import type { IChoice as IHumanClaspChoice } from "./human-clasp/IChoice";
import type { IHand as IHumanClaspHand } from "./human-clasp/IHand";
import { open as humanClaspOpen } from "./human-clasp/open";
import { prepareChoose as humanClaspPrepareChoose } from "./human-clasp/prepareChoose";
import { prepareClose as humanClaspPrepareClose } from "./human-clasp/prepareClose";

/** Fit both entered palms and return the requesting hand's clasp. */
export function prepareHumanMeetingClasp(
  props: IAutoMovieMotionHumanMeeting.IClasp,
): IAutoMovieMotionHumanMeeting.IClasped {
  const { side, point, amplitude, hands: [hand, partner] }:
    IAutoMovieMotionHumanMeeting.IClasp = props;
  const mine: IHumanClaspHand = {
    ...hand,
    offered: humanClaspOpen(hand.body, side),
  };
  const theirs: IHumanClaspHand = {
    ...partner,
    offered: humanClaspOpen(partner.body, side),
  };
  const choice: IHumanClaspChoice = humanClaspPrepareChoose(
    side,
    mine,
    theirs,
    props.fixedAttitude,
  )(point, amplitude);
  const { wrist, reference, turn } = choice.mine;
  return {
    wrist,
    reference,
    turn,
    clearance: choice.clearance,
    offered: mine.offered,
    fingers: props.close
      ? humanClaspPrepareClose(side, mine, theirs)(choice)
      : mine.offered,
  };
}
