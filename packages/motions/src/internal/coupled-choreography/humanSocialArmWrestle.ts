import type {
  IAutoMovieMotionHumanArmWrestle,
  IAutoMovieMotionHumanMutual,
  IAutoMovieMotionHumanSocial,
} from "@automovie/interface";

import type { HumanMutualPairRole } from "./HumanMutualPairRole";

/**
 * Cast both seated roles in one contest with a shared clock and table.
 */
export const humanSocialArmWrestle: IAutoMovieMotionHumanMutual<
  IAutoMovieMotionHumanSocial.IArmWrestle,
  HumanMutualPairRole
> = {
  name: "armWrestle",
  roles: ["one", "other"],
  act: (
    role: HumanMutualPairRole,
    params: IAutoMovieMotionHumanSocial.IArmWrestle,
    cast: Readonly<Record<HumanMutualPairRole, string>>,
  ): IAutoMovieMotionHumanMutual.IAct => {
    const other: HumanMutualPairRole = role === "one" ? "other" : "one";
    return {
      name: "armWrestle",
      params: {
        partner: cast[other],
        table: params.table,
        surface: params.surface,
        role: params.winner === role ? "winner" : "loser",
        timing: params.timing,
        sway: params.sway,
        pin: params.pin,
        ...(params.pads?.[role] === undefined
          ? {}
          : { pad: params.pads[role] }),
        ...(params.pads?.[other] === undefined
          ? {}
          : { partnerPad: params.pads[other] }),
      } satisfies IAutoMovieMotionHumanArmWrestle.IParams,
    };
  },
};
