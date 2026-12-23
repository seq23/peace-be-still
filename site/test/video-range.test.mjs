// The Hush Harbor video on the Bible Chat pages: an iPhone plays it only if the Worker answers byte ranges
// (Workers static assets answer a Range request with the whole file).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/app.js";

const PATH = "/media/hush-harbor-peace-be-still.mp4";
const file = readFileSync(new URL(`../public${PATH}`, import.meta.url));
// What static assets do: the whole file, status 200, whatever the request's Range says.
const env = { ASSETS: { fetch: async (request) => new Response(request.method === "HEAD" ? null : file, { status: 200, headers: { "Content-Type": "video/mp4", "Content-Length": String(file.length), ETag: '"v1"' } }) } };
const get = (headers = {}, method = "GET") => worker.fetch(new Request(`https://peacebestillapp.com${PATH}`, { method, headers }), env);
const bytes = async (res) => Buffer.from(await res.arrayBuffer());

test("an iPhone's first probe gets 206 with exactly those bytes", async () => {
  const res = await get({ Range: "bytes=0-1" });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("Content-Range"), `bytes 0-1/${file.length}`);
  assert.equal(res.headers.get("Content-Length"), "2");
  assert.equal(res.headers.get("Content-Type"), "video/mp4");
  assert.deepEqual(await bytes(res), file.subarray(0, 2));
});

test("an open range, a suffix and an end past the file are cut to the file", async () => {
  const size = file.length;
  for (const [range, start, end] of [[`bytes=${size - 10}-`, size - 10, size - 1], ["bytes=-5", size - 5, size - 1], [`bytes=100-${size + 999}`, 100, size - 1]]) {
    const res = await get({ Range: range });
    assert.equal(res.status, 206, range);
    assert.equal(res.headers.get("Content-Range"), `bytes ${start}-${end}/${size}`, range);
    assert.deepEqual(await bytes(res), file.subarray(start, end + 1), range);
  }
});

test("a range past the end is 416, not the whole file", async () => {
  const res = await get({ Range: `bytes=${file.length}-` });
  assert.equal(res.status, 416);
  assert.equal(res.headers.get("Content-Range"), `bytes */${file.length}`);
});

test("no range, a nonsense range, a stale If-Range or a HEAD gets the plain file, saying ranges are accepted", async () => {
  for (const headers of [{}, { Range: "bytes=9-3" }, { Range: "bytes=0-1,4-5" }, { Range: "bytes=0-1", "If-Range": '"old"' }]) {
    const res = await get(headers);
    assert.equal(res.status, 200, JSON.stringify(headers));
    assert.equal(res.headers.get("Accept-Ranges"), "bytes");
    assert.equal((await bytes(res)).length, file.length);
  }
  const head = await get({ Range: "bytes=0-1" }, "HEAD");
  assert.equal(head.status, 200);
  assert.equal((await bytes(head)).length, 0);
});
