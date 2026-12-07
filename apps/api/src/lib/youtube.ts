import { badRequest } from "./errors.js";

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{6,32}$/;

export function parseVideoId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw badRequest("Stream input is empty");

  if (VIDEO_ID_PATTERN.test(trimmed) && !trimmed.includes("/")) {
    return trimmed;
  }

  let url: URL;
  try {
    url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    throw badRequest(`Could not read a YouTube video ID from "${input}"`);
  }

  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id && VIDEO_ID_PATTERN.test(id)) return id;
  }

  if (host.endsWith("youtube.com")) {
    const vParam = url.searchParams.get("v");
    if (vParam && VIDEO_ID_PATTERN.test(vParam)) return vParam;

    const segments = url.pathname.split("/").filter(Boolean);
    const keyed = ["live", "embed", "shorts", "v"];
    for (let i = 0; i < segments.length; i += 1) {
      if (keyed.includes(segments[i]) && segments[i + 1]) {
        const candidate = segments[i + 1];
        if (VIDEO_ID_PATTERN.test(candidate)) return candidate;
      }
    }
  }

  throw badRequest(`Could not read a YouTube video ID from "${input}"`);
}

export function liveChatUrl(videoId: string): string {
  return `https://www.youtube.com/live_chat?is_popout=1&v=${videoId}`;
}

export function watchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
