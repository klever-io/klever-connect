---
'@klever/connect-encoding': patch
---

chore(deps): bundle protobufjs 7.6.6

The protobuf runtime bundled into the package moves from 7.6.5 to 7.6.6, which no longer lets malformed protobuf input decode across field and message boundaries (GHSA-85hq-9rm8-3w8q). Valid data decodes as before, and the public API is unchanged.
