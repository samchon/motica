/**
 * A body segment a helper, driver or weight law is placed on, named by the
 * humanoid bone it starts at: the segment runs from that bone's joint to the
 * next one down the chain (`shoulder` to the upper arm, `upperArm` to the
 * elbow, `lowerArm` to the wrist, `hand` to the middle finger's knuckle,
 * `upperChest` to the neck, `upperLeg` to the knee, `lowerLeg` to the ankle,
 * `foot` to the toes), as MetaHuman's body rig data places its helpers from
 * one core joint to the next.
 */
export type HumanBodySegmentName =
  | "shoulder"
  | "upperArm"
  | "lowerArm"
  | "hand"
  | "upperChest"
  | "upperLeg"
  | "lowerLeg"
  | "foot";
