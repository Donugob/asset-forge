import { NextResponse, NextRequest } from "next/server";
import { generatePayloadSchema, type GeneratePayload } from "@/lib/schema";
import { ImageResponse } from "@vercel/og";
import { SocialFlyer } from "@/templates/image/SocialFlyer";
import { SquarePitchFlyer } from "@/templates/image/SquarePitchFlyer";
import { VotesphereContestantFlyer } from "@/templates/image/VotesphereContestantFlyer";
import { validateApiKey } from "@/lib/api-auth";
import { createQrSvgData, resolveVoteUrl } from "@/lib/qr";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";

const fontsDir = path.join(process.cwd(), "public/fonts");

// Load static TTF fonts synchronously at cold boot to avoid network fetches in route handlers.
const fontBold = fs.readFileSync(path.join(fontsDir, "Montserrat-Bold.ttf"));
const fontRegular = fs.readFileSync(path.join(fontsDir, "Montserrat-Regular.ttf"));

const frauncesSemiBold = fs.readFileSync(path.join(fontsDir, "Fraunces-SemiBold.ttf"));
const frauncesExtraBold = fs.readFileSync(path.join(fontsDir, "Fraunces-ExtraBold.ttf"));
const frauncesBoldItalic = fs.readFileSync(path.join(fontsDir, "Fraunces-BoldItalic.ttf"));
const instrumentSemiBold = fs.readFileSync(path.join(fontsDir, "InstrumentSans-SemiBold.ttf"));
const instrumentBold = fs.readFileSync(path.join(fontsDir, "InstrumentSans-Bold.ttf"));
const plexMonoSemiBold = fs.readFileSync(path.join(fontsDir, "IBMPlexMono-SemiBold.ttf"));

type SatoriFont = {
  name: string;
  data: Buffer;
  weight: 400 | 600 | 700 | 800;
  style: "normal" | "italic";
};

const SUPPORTED_AVATAR_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
]);

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
const AVATAR_FETCH_TIMEOUT_MS = 4500;

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.startsWith("127.") ||
    host.startsWith("169.254.")
  );
}

/**
 * Validates and pre-fetches a contestant `avatar_url` into a Satori-safe data URI.
 * Returns `""` when empty, malformed, unreachable, or an unsupported format so
 * `VotesphereContestantFlyer` falls back cleanly to its no-avatar watermark layout.
 */
async function resolveUsableAvatarUrl(rawUrl?: string): Promise<string> {
  const trimmed = rawUrl?.trim() || "";
  if (!trimmed) return "";

  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "";
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    isPrivateOrLocalHostname(parsed.hostname)
  ) {
    return "";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AVATAR_FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "image/png,image/jpeg,image/webp,image/gif,*/*;q=0.8",
      },
    });
    if (!res.ok) return "";

    const mime = (res.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!SUPPORTED_AVATAR_MIMES.has(mime)) return "";

    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_AVATAR_BYTES) return "";

    const arrayBuffer = await res.arrayBuffer();
    if (
      arrayBuffer.byteLength === 0 ||
      arrayBuffer.byteLength > MAX_AVATAR_BYTES
    ) {
      return "";
    }

    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${mime === "image/jpg" ? "image/jpeg" : mime};base64,${base64}`;
  } catch (err) {
    console.warn("Avatar fetch failed; falling back to no-avatar layout:", err);
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function renderImageTemplate(
  payload: GeneratePayload,
  headers: Headers,
  selfHost: string,
): Promise<ImageResponse> {
  const { template_id, branding, data } = payload;
  const width = 1080;

  if (template_id === "votesphere_contestant") {
    const { href, displayUrl } = resolveVoteUrl(data, headers, selfHost);
    const qr = createQrSvgData(href);
    const resolvedAvatarUrl = await resolveUsableAvatarUrl(data.avatar_url);
    const resolvedData =
      resolvedAvatarUrl === (data.avatar_url || "")
        ? data
        : { ...data, avatar_url: resolvedAvatarUrl };

    const fonts: SatoriFont[] = [
      { name: "Fraunces", data: frauncesSemiBold, weight: 600, style: "normal" },
      { name: "Fraunces", data: frauncesExtraBold, weight: 800, style: "normal" },
      { name: "Fraunces", data: frauncesBoldItalic, weight: 700, style: "italic" },
      { name: "Instrument Sans", data: instrumentSemiBold, weight: 600, style: "normal" },
      { name: "Instrument Sans", data: instrumentBold, weight: 700, style: "normal" },
      { name: "IBM Plex Mono", data: plexMonoSemiBold, weight: 600, style: "normal" },
    ];

    return new ImageResponse(
      <VotesphereContestantFlyer
        data={resolvedData}
        branding={branding}
        voteUrl={href}
        displayUrl={displayUrl}
        qr={qr}
      />,
      {
        width,
        height: 1350,
        fonts,
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      },
    );
  }

  const defaultFonts: SatoriFont[] = [
    { name: "Inter", data: fontBold, weight: 700, style: "normal" },
    { name: "Inter", data: fontRegular, weight: 400, style: "normal" },
  ];

  const element =
    template_id === "vertical_pitch" ? (
      <SquarePitchFlyer data={data} branding={branding} />
    ) : (
      <SocialFlyer data={data} branding={branding} />
    );

  return new ImageResponse(element, {
    width,
    height: 1080,
    fonts: defaultFonts,
    headers: {
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const authError = await validateApiKey(req);
    if (authError) return authError;

    const json = await req.json();

    // Strict Payload Validation
    const result = generatePayloadSchema.safeParse(json);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: result.error.issues },
        { status: 400 },
      );
    }

    return await renderImageTemplate(result.data, req.headers, req.nextUrl.host);
  } catch (error: unknown) {
    console.error("Image Generation Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
