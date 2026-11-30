import { readFile } from "node:fs/promises"
import { createServer } from "node:http"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const routes = new Map([
  ["/", { file: join(projectRoot, "preview.html"), contentType: "text/html; charset=utf-8" }],
  ["/src/index.js", { file: join(projectRoot, "src/index.js"), contentType: "text/javascript; charset=utf-8" }],
])

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "no-store" })
    response.end()
    return
  }

  const pathname = new URL(request.url ?? "/", "http://localhost").pathname
  const route = routes.get(pathname)

  if (!route) {
    response.writeHead(404, { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" })
    response.end("Not found")
    return
  }

  try {
    const contents = await readFile(route.file)
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": contents.byteLength,
      "Content-Type": route.contentType,
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    })
    response.end(request.method === "HEAD" ? undefined : contents)
  } catch {
    response.writeHead(500, { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" })
    response.end("Preview resource unavailable")
  }
})

const port = Number(process.env.PORT ?? 4173)
server.listen(port, "0.0.0.0", () => {
  process.stdout.write(`dotenv-key-diff playground listening on ${port}\n`)
})
