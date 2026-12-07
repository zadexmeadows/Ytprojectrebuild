import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { MessageType } from "@ytproject/db";
import { env } from "../env.js";
import { CaptureError } from "../lib/errors.js";
import type { RawChatItem, ParsedAmount } from "./types.js";

let sharedBrowser: Browser | null = null;

export async function getBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) return sharedBrowser;

  sharedBrowser = await chromium.launch({
    headless: env.CAPTURE_HEADLESS,
    args: [
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--mute-audio",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding"
    ]
  });

  sharedBrowser.on("disconnected", () => {
    sharedBrowser = null;
  });

  return sharedBrowser;
}

export async function closeBrowser() {
  if (sharedBrowser) {
    const browser = sharedBrowser;
    sharedBrowser = null;
    await browser.close().catch(() => undefined);
  }
}

export function liveChatUrl(videoId: string): string {
  return `https://www.youtube.com/live_chat?is_popout=1&v=${videoId}`;
}

export async function openChatPage(videoId: string): Promise<{
  context: BrowserContext;
  page: Page;
}> {
  const browser = await getBrowser();

  const context = await browser.newContext({
    viewport: { width: 480, height: 900 },
    locale: "en-US",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
  });

  await context.route("**/*", (route) => {
    const type = route.request().resourceType();
    if (type === "image" || type === "media" || type === "font") {
      return route.abort();
    }
    return route.continue();
  });

  const page = await context.newPage();

  await page.goto(liveChatUrl(videoId), {
    waitUntil: "domcontentloaded",
    timeout: 45_000
  });

  await dismissConsentIfPresent(page);
  await detectBlockingState(page);

  try {
    await page.waitForSelector("yt-live-chat-renderer, yt-live-chat-item-list-renderer", {
      timeout: 30_000
    });
  } catch {
    await detectBlockingState(page);
    throw new CaptureError(
      "selector_not_found",
      "Live chat container did not appear. YouTube may have changed its layout; verify selectors in youtubeAdapter.ts",
      true
    );
  }

  return { context, page };
}

async function dismissConsentIfPresent(page: Page) {
  const candidates = [
    'button[aria-label*="Accept"]',
    'button[aria-label*="Agree"]',
    'form[action*="consent"] button',
    "tp-yt-paper-button#button[aria-label]"
  ];

  for (const selector of candidates) {
    const button = page.locator(selector).first();
    if ((await button.count()) > 0) {
      await button.click({ timeout: 3_000 }).catch(() => undefined);
      await page.waitForTimeout(800);
      return;
    }
  }
}

export async function detectBlockingState(page: Page) {
  const bodyText = (await page.locator("body").innerText().catch(() => "")).toLowerCase();

  if (bodyText.includes("sign in to confirm") || bodyText.includes("sign in to continue")) {
    throw new CaptureError("login_required", "YouTube requires sign-in for this chat", false);
  }
  if (bodyText.includes("age-restricted") || bodyText.includes("age restricted")) {
    throw new CaptureError("age_restricted", "This video is age-restricted", false);
  }
  if (bodyText.includes("chat is disabled") || bodyText.includes("live chat is disabled")) {
    throw new CaptureError("chat_disabled", "Live chat is disabled for this video", false);
  }
  if (bodyText.includes("chat replay is not available") || bodyText.includes("this live chat has ended")) {
    throw new CaptureError("stream_ended", "This live stream has ended", false);
  }
  if (bodyText.includes("video unavailable") || bodyText.includes("video is unavailable") || bodyText.includes("private video")) {
    throw new CaptureError("video_unavailable", "The video is unavailable or private", false);
  }
  if (bodyText.includes("stream is offline") || bodyText.includes("waiting for")) {
    throw new CaptureError("stream_offline", "The stream is not live yet", true);
  }
}

/**
 * VERIFY THIS FUNCTION AGAINST A LIVE STREAM.
 * Runs inside the browser page. Reads every chat item currently rendered
 * and returns a plain object list. Selectors reflect YouTube's live chat
 * DOM as of late 2024; adjust here if capture logs show selector_not_found
 * or zero messages on a stream that clearly has chat.
 */
export async function readChatItems(page: Page): Promise<RawChatItem[]> {
  return page.evaluate(() => {
    const ITEM_SELECTOR = [
      "yt-live-chat-text-message-renderer",
      "yt-live-chat-paid-message-renderer",
      "yt-live-chat-paid-sticker-renderer",
      "yt-live-chat-membership-item-renderer",
      "yt-live-chat-sponsorships-gift-purchase-announcement-renderer",
      "yt-live-chat-viewer-engagement-message-renderer"
    ].join(",");

    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(`#items ${ITEM_SELECTOR}`)
    );

    const text = (el: Element | null | undefined) =>
      (el?.textContent ?? "").replace(/\s+/g, " ").trim();

    return nodes.map((node) => {
      const tag = node.tagName.toLowerCase();

      let messageType = "text";
      if (tag.includes("paid")) messageType = "paid";
      else if (tag.includes("membership") || tag.includes("sponsorships")) messageType = "membership";
      else if (tag.includes("viewer-engagement")) messageType = "system";

      const messageEl = node.querySelector("#message");
      const messageText = messageEl
        ? Array.from(messageEl.childNodes)
            .map((child) => {
              if (child.nodeType === Node.TEXT_NODE) return child.textContent ?? "";
              const el = child as HTMLElement;
              if (el.tagName === "IMG") {
                return el.getAttribute("alt") ?? el.getAttribute("shared-tooltip-text") ?? "";
              }
              return el.textContent ?? "";
            })
            .join("")
            .replace(/\s+/g, " ")
            .trim()
        : text(node.querySelector("#purchase-amount, #header-subtext, #text"));

      const authorEl = node.querySelector("#author-name");
      const authorName = text(authorEl) || "Unknown";

      const avatarImg = node.querySelector<HTMLImageElement>("#author-photo img, #img");
      const authorAvatarUrl = avatarImg?.getAttribute("src") ?? null;

      const authorChannelId =
        node.getAttribute("author-external-channel-id") ??
        node.querySelector("[author-external-channel-id]")?.getAttribute("author-external-channel-id") ??
        null;

      const badges = Array.from(
        node.querySelectorAll("yt-live-chat-author-badge-renderer")
      )
        .map((badge) => badge.getAttribute("aria-label") ?? badge.getAttribute("type") ?? "")
        .filter(Boolean);

      const amountText = text(node.querySelector("#purchase-amount, #purchase-amount-chip")) || null;

      return {
        externalId: node.id || null,
        authorName,
        authorChannelId,
        authorAvatarUrl,
        text: messageText,
        messageType,
        amountText,
        badges,
        observedAtText: text(node.querySelector("#timestamp")) || null
      };
    });
  }) as Promise<RawChatItem[]>;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  $: "USD",
  "US$": "USD",
  "CA$": "CAD",
  "A$": "AUD",
  "NZ$": "NZD",
  "HK$": "HKD",
  "MX$": "MXN",
  "R$": "BRL",
  "£": "GBP",
  "€": "EUR",
  "¥": "JPY",
  "₹": "INR",
  "₩": "KRW",
  "₱": "PHP",
  "₽": "RUB",
  "₺": "TRY",
  "Rs": "PKR",
  "PKR": "PKR",
  "SEK": "SEK",
  "CHF": "CHF"
};

export function parseAmount(amountText: string | null): ParsedAmount {
  if (!amountText) return { amountMicros: null, currency: null };

  const cleaned = amountText.replace(/\u00a0/g, " ").trim();
  const numberMatch = cleaned.match(/[\d,]+(?:\.\d+)?/);
  if (!numberMatch) return { amountMicros: null, currency: null };

  const numeric = Number(numberMatch[0].replace(/,/g, ""));
  if (!Number.isFinite(numeric)) return { amountMicros: null, currency: null };

  const symbolPart = cleaned.replace(numberMatch[0], "").trim();
  let currency: string | null = null;

  const sortedSymbols = Object.keys(CURRENCY_SYMBOLS).sort((a, b) => b.length - a.length);
  for (const symbol of sortedSymbols) {
    if (symbolPart.includes(symbol)) {
      currency = CURRENCY_SYMBOLS[symbol];
      break;
    }
  }

  if (!currency && /^[A-Z]{3}$/.test(symbolPart)) currency = symbolPart;

  return {
    amountMicros: BigInt(Math.round(numeric * 1_000_000)),
    currency
  };
}

export function normaliseMessageType(value: string): MessageType {
  const allowed: MessageType[] = [
    "text",
    "paid",
    "membership",
    "milestone",
    "moderation",
    "system",
    "unknown"
  ];
  return allowed.includes(value as MessageType) ? (value as MessageType) : "unknown";
}
