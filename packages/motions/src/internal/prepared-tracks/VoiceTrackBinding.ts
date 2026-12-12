import type { IVoiceInputBinding } from "./IVoiceInputBinding";
import type { IVoiceMountedBinding } from "./IVoiceMountedBinding";

/** The reference used by the hands on the instrument. */
export type VoiceTrackBinding = IVoiceInputBinding | IVoiceMountedBinding;
