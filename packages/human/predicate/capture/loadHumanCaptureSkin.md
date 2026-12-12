# src/capture/loadHumanCaptureSkin.ts#loadHumanCaptureSkin

## @evidence contracts/development/common.md#meaningful-documentation

Call once while opening a posed subject. The local CLI page reports each cache phase as it starts, then the identity, archive size in bytes, preparation count and costs in milliseconds. Capture forwards these browser measurements to standard error. Without a loopback page the caller gets a fresh preparation.

## @evidence contracts/development/implementation.md#principled-implementation

The loader requests the versioned identity from the same origin. A valid response restores the skin. The host reports an out-of-budget file as an empty entry with a size refusal, so the client can replace it. The decoder refuses damaged data before restoring the model. Both paths prepare a fresh skin. A failed write leaves that result usable. The host publishes complete uploads by renaming them into place. Preparation errors propagate to the subject.

## @evidence contracts/development/implementation.md#efficient-algorithms

The subject hashes the inputs once. A hit performs one download and skips preparation. A miss prepares once and uploads only to a responding archive store. The loader sends a Blob because the request inspector copies raw byte buffers into its protocol messages in both [Chromium 148](https://github.com/chromium/chromium/blob/148.0.7778.96/third_party/blink/renderer/core/inspector/inspector_network_agent.cc#L828-L857) and [Chromium 151](https://github.com/chromium/chromium/blob/151.0.7922.34/third_party/blink/renderer/core/inspector/inspector_network_agent.cc#L841-L870). The CLI and the reader enforce one GiB per archive. The host retains one file per version and identity under the production's package cache until that entry is replaced or the cache is cleared. The loader holds no process-wide copy.
