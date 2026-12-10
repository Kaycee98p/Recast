import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type OutputFormat = "linkedin" | "x_thread" | "summary";

interface RepurposeBody {
  content?: unknown;
  format?: unknown;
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

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isValidFormat(value: unknown): value is OutputFormat {
  return value === "linkedin" || value === "x_thread" || value === "summary";
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("api key")) {
    return {
      status: 401,
      message: "Gemini API key is missing or invalid. Check your key in Settings > Secrets.",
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

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "256kb" }));

  app.post("/api/repurpose", async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as RepurposeBody;
    const rawContent = typeof body.content === "string" ? body.content.trim() : "";
    const format = body.format;

    if (!rawContent) {
      res.status(400).json({ error: "Paste some content before repurposing." });
      return;
    }

    if (rawContent.length > 25000) {
      res.status(400).json({ error: "Content is too long. Please keep it under 25,000 characters." });
      return;
    }

    if (!isValidFormat(format)) {
      res.status(400).json({ error: "Choose a valid format: LinkedIn, X thread, or Summary." });
      return;
    }

    try {
      const ai = createAiClient();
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
        res.status(502).json({ error: "Empty response received. Please try again." });
        return;
      }

      res.json({ result: resultText, format });
    } catch (err) {
      const mapped = formatApiError(err);
      console.error("[/api/repurpose] error:", err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Recast server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
