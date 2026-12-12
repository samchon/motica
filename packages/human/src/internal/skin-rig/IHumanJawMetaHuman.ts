/** MetaHuman's jaw at rest and under each ARKit jaw channel at weight 1. */
export interface IHumanJawMetaHuman {
  /** The lower central incisors' edge from the eyes' midpoint, `[x, y]` mm. */
  incisor: readonly [number, number];

  /** `FACIAL_C_Jaw` from the eyes' midpoint, `[x, y]` mm. */
  joint: readonly [number, number];

  /** Each channel's motion of `FACIAL_C_Jaw` at weight 1. */
  channels: readonly {
    /** The ARKit channel. */
    channel: "jawOpen" | "jawLeft" | "jawRight" | "jawForward";
    /** Unit rotation axis, AutoMovie frame. */
    axis: readonly [number, number, number];
    /** Rotation about `axis`, degrees. */
    degrees: number;
    /** Slide of the joint's origin, mm. */
    slide: readonly [number, number, number];
  }[];
}
