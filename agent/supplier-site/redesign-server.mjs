import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "./catalog.mjs";
import { renderRedesignPage } from "./redesign.mjs";

const publicDirectory = new URL("./public/", import.meta.url);
const applicationFile = fileURLToPath(import.meta.url);
const port = 4174;
const catalog = await loadCatalog();

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  try {
    const url = new URL(request.url, `http://127.0.0.1:${port}`);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/redesign.css") {
      const css = await readFile(new URL("./redesign.css", import.meta.url));
      respond(response, request.method, 200, "text/css; charset=utf-8", css);
      return;
    }
    const image = path.match(/^\/images\/[a-z-]+\.webp$/);
    if (image) {
      const file = await readFile(new URL(`.${image[0]}`, publicDirectory));
      respond(response, request.method, 200, "image/webp", file);
      return;
    }
    const page = renderRedesignPage(path, url.searchParams, catalog);
    respond(response, request.method, page.status, "text/html; charset=utf-8", page.html);
  } catch (error) {
    if (error.code === "ENOENT") {
      respond(response, request.method, 404, "text/plain; charset=utf-8", "Not found");
      return;
    }
    console.error(error);
    respond(response, request.method, 500, "text/plain; charset=utf-8", "Request failed");
  }
});

function respond(response, method, status, type, body) {
  response.writeHead(status, {
    "Content-Type": type,
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
  });
  response.end(method === "HEAD" ? undefined : body);
}

if (process.argv[1] && resolve(process.argv[1]) === applicationFile) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`Herb desk available at http://127.0.0.1:${port}`);
  });
}
