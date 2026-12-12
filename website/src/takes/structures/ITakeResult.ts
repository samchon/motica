import type { IPlaygroundRefusal, ITake } from "@automovie/gallery";

/** What computing a composition gives. */
export type ITakeResult =
  | {
      /** The composition plans. */
      kind: "take";

      /** Its take. */
      take: ITake;
    }
  | {
      /** The packages refused it. */
      kind: "refusal";

      /** Why, in their words. */
      refusal: IPlaygroundRefusal;

      /** The real sampled fallback for a preview, when drawable. */
      value: ITake | null;
    };
