import test from "node:test";
import assert from "node:assert/strict";
import { detectMediaType, mediaRange } from "../lib/post-media.ts";

test("media signatures distinguish images and reel containers from unrelated data", () => {
  assert.equal(detectMediaType(Buffer.from("0000ftypisom0000")), "video/mp4");
  assert.equal(detectMediaType(Buffer.from("0000ftypavif0000")), null);
  assert.equal(detectMediaType(Buffer.from("1a45dfa300007765626d000000000000", "hex")), "video/webm");
  assert.equal(detectMediaType(Buffer.from("<html>no media here</html>")), null);
  assert.equal(detectMediaType(Buffer.alloc(0)), null);
});

test("byte ranges support suffixes, seeks, clipped ends and reject invalid requests", () => {
  assert.deepEqual(mediaRange("bytes=5-", 20), { start: 5, end: 19 });
  assert.deepEqual(mediaRange("bytes=-4", 20), { start: 16, end: 19 });
  assert.deepEqual(mediaRange("bytes=0-100", 20), { start: 0, end: 19 });
  for (const value of ["bytes=20-", "bytes=-0", "bytes=8-2", "bytes=-", "bytes=1-2,3-4", "other"]) {
    assert.equal(mediaRange(value, 20), null);
  }
});
