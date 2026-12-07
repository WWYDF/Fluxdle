import path from "node:path";

const MEDIA_DIR = path.join(import.meta.dir, '../core/media');

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Serves files from src/core/media at /media/*.
 * Handles byte-range requests (206 Partial Content), which Safari requires
 * for <video> playback and which every browser uses for seeking.
 */
export async function serveMedia(req: Request): Promise<Response> {
  let relative: string;
  try {
    relative = decodeURIComponent(new URL(req.url).pathname.slice("/media/".length));
  } catch {
    return notFound();
  }

  // Block path traversal (e.g. /media/../utils.ts)
  const filePath = path.resolve(MEDIA_DIR, relative);
  if (!filePath.startsWith(MEDIA_DIR + path.sep)) return notFound();

  const file = Bun.file(filePath);
  if (!(await file.exists())) return notFound();

  const size = file.size;
  const headers = {
    "Accept-Ranges": "bytes",
    "Content-Type": file.type,
    "Cache-Control": "public, max-age=3600",
  };

  const match = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return new Response(file, { headers });

  const [, startStr = "", endStr = ""] = match;
  let start: number;
  let end: number;
  if (startStr === "") {
    // Suffix range: "bytes=-500" means the last 500 bytes
    start = Math.max(size - Number(endStr), 0);
    end = size - 1;
  } else {
    start = Number(startStr);
    end = endStr === "" ? size - 1 : Math.min(Number(endStr), size - 1);
  }

  if (start > end || start >= size) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  }

  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}` },
  });
}