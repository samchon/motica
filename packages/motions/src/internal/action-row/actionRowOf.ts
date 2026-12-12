import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
} from "@automovie/interface";

/**
 * Name a row of an action.
 */
export function actionRowOf<P extends object, Fixed extends keyof P>(
  name: string,
  law: IAutoMovieMotionHumanActionLaw<P>,
  fixed: Pick<P, Fixed>,
): IAutoMovieMotionHumanActionLaw<Omit<P, Fixed>> {
  function resolve(given: object): object {
    const merged: object = { ...given, ...fixed };
    return law.resolve?.(merged) ?? merged;
  }
  return {
    name,
    family: law.family ?? law.name,
    resolve,
    interrupts: law.interrupts,
    ...(law.accepts === undefined ? {} : { accepts: law.accepts }),
    ...(law.yields === undefined ? {} : { yields: law.yields }),
    ...(law.overlay === undefined ? {} : { overlay: law.overlay }),
    ...(law.physical === undefined ? {} : { physical: law.physical }),
    ...(law.balance === undefined ? {} : { balance: law.balance }),
    plan: (
      context: IAutoMovieMotionHumanActionContext<Omit<P, Fixed>>,
    ): ReturnType<typeof law.plan> =>
      law.plan(context as unknown as IAutoMovieMotionHumanActionContext<P>),
    // The owner's demands, read from the resolved parameters as its plan
    // reads them.
    ...(law.demands === undefined
      ? {}
      : {
          demands: (
            ahead: IAutoMovieMotionHumanActionLaw.IAhead<Omit<P, Fixed>>,
          ): readonly IAutoMovieMotionHumanActionLaw.IDemand[] =>
            law.demands!(
              ahead as unknown as IAutoMovieMotionHumanActionLaw.IAhead<P>,
            ),
        }),
    // The owner's plant, read from the resolved parameters as its plan
    // reads them.
    ...(law.plants === undefined
      ? {}
      : {
          plants: (
            params: Omit<P, Fixed>,
          ): IAutoMovieMotionHumanActionLaw.IPlant | undefined =>
            law.plants!(params as unknown as P),
        }),
  };
}
