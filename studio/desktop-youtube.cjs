const { execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const helper = path.join(__dirname, "youtube-keychain");
const keyPattern = /^[A-Za-z0-9_-]{10,200}$/;
const privateError = (code) => Object.assign(new Error("YouTube operation failed"), { code });

function keychain(operation, value) {
  return new Promise((resolve, reject) => {
    const child = execFile(helper, [operation], { timeout: 5000, maxBuffer: 1024 },
      (error, stdout) => {
        if (error?.code === 3 && operation !== "save") return resolve("");
        if (error) return reject(privateError(503));
        if (operation === "read" && !keyPattern.test(stdout)) return reject(privateError(503));
        resolve(stdout);
      }
    );
    child.stdin.on("error", () => {});
    child.stdin.end(value);
  });
}

async function payload(req) {
  const length = Number(req.headers["content-length"]);
  if (req.headers["content-type"] !== "application/json" || !Number.isInteger(length) || length < 2 || length > 2500)
    throw privateError(400);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw privateError(400);
  }
}

async function google(key, params) {
  const endpoint = params ? "search?" + params : "i18nRegions?part=snippet&hl=en_US";
  try {
    const response = await fetch("https://www.googleapis.com/youtube/v3/" + endpoint, {
      headers: { "X-Goog-Api-Key": key },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if (!response.ok) throw privateError(response.status < 500 ? 422 : 502);
    const result = await response.json();
    if (!Array.isArray(result.items)) throw privateError(502);
    if (!params) return {};
    return {
      items: result.items.filter((item) =>
        /^[\w-]{11}$/.test(item?.id?.videoId || "") &&
        typeof item.snippet?.title === "string" &&
        typeof item.snippet?.channelTitle === "string"
      ).map(({id, snippet}) => ({
        id: { videoId: id.videoId },
        snippet: { title: snippet.title, channelTitle: snippet.channelTitle },
      })),
    };
  } catch (error) {
    throw privateError(error.code === 422 ? 422 : 502);
  }
}

let busy = false;
async function youtubeRoute(req, url, origin, reply) {
  // Requests must come from this editor, not an embedded or remote page.
  if (req.headers["sec-fetch-site"] !== "same-origin" ||
      req.headers["x-kit"] !== "youtube" ||
      (req.method !== "GET" && req.headers.origin !== origin))
    return reply(404);
  if (!fs.existsSync(helper)) return reply(404);
  const json = (value) => reply(200, JSON.stringify(value), "application/json");
  try {
    const route = req.method + " " + url;
    if (route === "GET /youtube/key")
      return json({ remembered: Boolean(await keychain("read")) });
    if (route === "PUT /youtube/key" || route === "DELETE /youtube/key") {
      if (busy) return reply(409);
      busy = true;
      try {
        if (req.method === "PUT") {
          const key = (await payload(req))?.key;
          if (typeof key !== "string" || !keyPattern.test(key)) return reply(400);
          await google(key);
          await keychain("save", key);
          return json({ remembered: true });
        }
        await keychain("remove");
        return json({ remembered: false });
      } finally {
        busy = false;
      }
    }
    if (route === "POST /youtube/test" || route === "POST /youtube/search") {
      const key = await keychain("read");
      if (!key) return reply(409);
      if (url === "/youtube/test") return json(await google(key));
      const q = (await payload(req))?.q;
      if (typeof q !== "string" || !q.trim() || q.length > 250) return reply(400);
      const params = new URLSearchParams({
        part: "snippet", type: "video", safeSearch: "strict",
        videoEmbeddable: "true", videoSyndicated: "true", maxResults: 12, q
      });
      return json(await google(key, params));
    }
    return reply(404);
  } catch (error) {
    // Do not return raw Keychain errors, upstream bodies or credentials.
    return reply([400, 422, 502, 503].includes(error.code) ? error.code : 500);
  }
}
module.exports = { youtubeRoute };
