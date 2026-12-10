import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

type OutputFormat = "linkedin" | "x_thread" | "summary";

interface VercelCompatibleRequest extends IncomingMessage {
  body?: unknown;
}

const FORMAT_INSTRUCTIONS: Record<OutputFormat, string> = {
  linkedin: [
    "You are an editor who turns rough notes, transcripts, and long-form drafts into crisp, human LinkedIn posts.",
    "Rules:",
    "- Write plain text only. Do NOT use markdown formatting (no **bold**, no # headings, no bullet asterisks).",
    "- Start with a clear, compelling 1-line hook that stands on its own.",
    "- Use short, airy paragraphs (1–2 sentences each) separated by blank lines so it reads effortlessly on mobile and desktop.",
    "- Preserve the author's real ideas, specifics, and voice. Do not invent facts or metrics.",
    "- Avoid generic AI clichés ('In today's fast-paced world', 'Game-changer', 'Unlock', excessive emojis, or hashtag walls).",
    "- End with a crisp, memorable closing thought or grounded question.",
    "- Aim for 80 to 180 words unless the source is very brief.",
    "- Output ONLY the final LinkedIn post text, with no preamble or commentary.",
  ].join("\n"),

  x_thread: [
    "You are an editor who turns rough notes, transcripts, and long-form drafts into tight, high-signal X (Twitter) threads.",
    "Rules:",
    "- Write plain text only. Do NOT use markdown formatting (no **bold**, no # headings).",
    "- Structure as 4 to 7 numbered posts formatted as '1/ ...', '2/ ...', etc., separated by a blank line.",
    "- Keep EVERY individual post strictly under 265 characters so it fits cleanly within X's character limit.",
    "- Post 1/ should state the core insight clearly and pull the reader into the thread without cheesy filler or emoji clutter.",
    "- Each subsequent post should deliver one distinct idea, step, or sharp takeaway from the source material.",
    "- End the final post with a concise wrap-up.",
    "- Preserve the author's authentic voice and facts. Do not invent details.",
    "- Output ONLY the thread posts, with no preamble or commentary.",
  ].join("\n"),

  summary: [
    "You are an editorial assistant who distills notes, articles, and transcripts into clear, scannable short summaries.",
    "Rules:",
    "- Write clean plain text ready to paste into Slack, email, or notes. Do NOT use markdown syntax like **bold** or # headings.",
    "- Start with a single 1–2 sentence core takeaway.",
    "- Follow with a blank line and 3 to 4 concise key points prefixed with '• ' (one insight per line).",
    "- Keep the entire summary crisp and under 120 words.",
    "- Preserve the exact meaning and facts of the source material without fluff.",
    "- Output ONLY the summary, with no preamble or commentary.",
  ].join("\n"),
};

function isValidFormat(value: unknown): value is OutputFormat {
  return value === "linkedin" || value === "x_thread" || value === "summary";
}

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelCompatibleRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === "object") {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === "string") {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("api key")) {
    return {
      status: 401,
      message: "Gemini API key is missing or invalid. Check GEMINI_API_KEY in your Vercel Environment Variables.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: "Rate limit or quota reached. Please wait a moment and try again.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 502,
      message: "The requested Gemini model is unavailable right now.",
    };
  }
  return {
    status: 500,
    message: "Could not repurpose content right now. Please try again.",
  };
}

export default async function handler(req: VercelCompatibleRequest, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: "Invalid JSON request body." });
    return;
  }

  const rawContent = typeof body.content === "string" ? body.content.trim() : "";
  const format = body.format;

  if (!rawContent) {
    sendJson(res, 400, { error: "Paste some content before repurposing." });
    return;
  }

  if (rawContent.length > 25000) {
    sendJson(res, 400, { error: "Content is too long. Please keep it under 25,000 characters." });
    return;
  }

  if (!isValidFormat(format)) {
    sendJson(res, 400, { error: "Choose a valid format: LinkedIn, X thread, or Summary." });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(res, 500, {
      error: "GEMINI_API_KEY is not configured. Add it in Vercel Project Settings > Environment Variables.",
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Repurpose the following content:\n\n${rawContent}`,
      config: {
        systemInstruction: FORMAT_INSTRUCTIONS[format],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const resultText = (response.text ?? "").trim();
    if (!resultText) {
      sendJson(res, 502, { error: "Empty response received. Please try again." });
      return;
    }

    sendJson(res, 200, { result: resultText, format });
  } catch (err) {
    const mapped = formatApiError(err);
    console.error("[api/repurpose] error:", err);
    sendJson(res, mapped.status, { error: mapped.message });
  }
}
