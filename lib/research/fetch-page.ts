// Fetches a web page and converts its main content to plain markdown text.
import { NodeHtmlMarkdown } from "node-html-markdown";
import { fetchWithTimeout, truncate } from "./http";

const nhm = new NodeHtmlMarkdown({
  ignore: [
    "script",
    "style",
    "noscript",
    "iframe",
    "svg",
    "img",
    "video",
    "audio",
    "nav",
    "header",
    "footer",
    "aside",
    "form",
    "button",
  ],
  keepDataImages: false,
  maxConsecutiveNewlines: 2,
});

function mainHtml(html: string): string {
  const pick = (re: RegExp) => re.exec(html)?.[1];
  return (
    pick(/<main[^>]*>([\s\S]*?)<\/main>/i) ??
    pick(/<article[^>]*>([\s\S]*?)<\/article>/i) ??
    pick(/<body[^>]*>([\s\S]*?)<\/body>/i) ??
    html
  );
}

export async function fetchPageText(
  url: string,
  signal: AbortSignal,
  maxChars = 6000
): Promise<string | null> {
  const res = await fetchWithTimeout(url, {
    signal,
    timeoutMs: 7000,
    headers: {
      // Some health sites refuse unknown agents; identify as a normal browser.
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });
  if (!res.ok) return null;
  if (!(res.headers.get("content-type") ?? "").includes("html")) return null;

  // Cap HTML size so a huge page can't stall the server while converting.
  const html = (await res.text()).slice(0, 600_000);
  const markdown = nhm
    .translate(mainHtml(html))
    .slice(0, maxChars * 2)
    // Drop markdown links' URLs and leftover image syntax to save tokens
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return markdown.length > 200 ? truncate(markdown, maxChars) : null;
}
