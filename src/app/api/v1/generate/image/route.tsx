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

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
const AVATAR_FETCH_TIMEOUT_MS = 4500;
const SATORI_IMAGE_ACCEPT_HEADER = "image/jpeg, image/png, image/gif;q=0.9";

type SatoriRasterMime = "image/png" | "image/jpeg" | "image/gif";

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
 * Inspects raw magic bytes rather than trusting HTTP Content-Type headers.
 * Next.js's bundled `@vercel/og` only supports PNG, JPEG, and GIF data URIs
 * (passing `data:image/webp` causes `TypeError: u2 is not iterable`).
 */
function detectSatoriRasterMime(bytes: Uint8Array): SatoriRasterMime | null {
  if (
    bytes.byteLength >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.byteLength >= 10 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "image/gif";
  }

  return null;
}

async function fetchSatoriAvatarDataUri(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AVATAR_FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        // Explicitly omit image/webp and image/avif so CDNs like ImageKit
        // do not auto-convert .jpg/.png portraits into WebP.
        Accept: SATORI_IMAGE_ACCEPT_HEADER,
      },
    });
    if (!res.ok) return null;

    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_AVATAR_BYTES) return null;

    const arrayBuffer = await res.arrayBuffer();
    if (
      arrayBuffer.byteLength === 0 ||
      arrayBuffer.byteLength > MAX_AVATAR_BYTES
    ) {
      return null;
    }

    const bytes = new Uint8Array(arrayBuffer);
    const detectedMime = detectSatoriRasterMime(bytes);
    if (!detectedMime) return null;

    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${detectedMime};base64,${base64}`;
  } catch (err) {
    console.warn("Avatar fetch failed:", err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validates and pre-fetches a contestant `avatar_url` into a Satori-safe PNG/JPEG/GIF data URI.
 * Returns `""` when empty, malformed, unreachable, or an unsupported format so
 * `VotesphereContestantFlyer` falls back cleanly to its no-avatar watermark layout.
 */
async function resolveUsableAvatarUrl(rawUrl?: string): Promise<string> {
  const trimmed = rawUrl?.trim() || "";
  if (!trimmed) return "";

  const dataUriMatch = /^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/i.exec(
    trimmed,
  );
  if (dataUriMatch) {
    const bytes = Uint8Array.from(Buffer.from(dataUriMatch[2], "base64"));
    const detectedMime = detectSatoriRasterMime(bytes);
    return detectedMime
      ? `data:${detectedMime};base64,${dataUriMatch[2]}`
      : "";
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

  const direct = await fetchSatoriAvatarDataUri(parsed.toString());
  if (direct) return direct;

  // If an ImageKit asset was uploaded as WebP/HEIC/AVIF (or forced f-webp/f-auto),
  // ask ImageKit to transcode it to JPEG on the fly.
  const host = parsed.hostname.toLowerCase();
  if (host === "ik.imagekit.io" || host.endsWith(".imagekit.io")) {
    const fallbackUrl = new URL(parsed.toString());
    const existingTr = fallbackUrl.searchParams.get("tr");
    const nonFormatParts = existingTr
      ? existingTr
          .split(",")
          .map((part) => part.trim())
          .filter((part) => part && !/^f-/i.test(part))
      : [];
    const nextTr = [...nonFormatParts, "f-jpg"].join(",");
    if (nextTr !== existingTr) {
      fallbackUrl.searchParams.set("tr", nextTr);
      const transcoded = await fetchSatoriAvatarDataUri(fallbackUrl.toString());
      if (transcoded) return transcoded;
    }
  }

  return "";
}

async function renderImageTemplate(
  payload: GeneratePayload,
  headers: Headers,
  selfHost: string,
): Promise<Response> {
  const { template_id, branding, data } = payload;
  const width = 1080;

  if (template_id === "votesphere_contestant") {
    const { href, displayUrl } = resolveVoteUrl(data, headers, selfHost);
    const qr = createQrSvgData(href);
    const resolvedAvatarUrl = await resolveUsableAvatarUrl(data.avatar_url);

    const fonts: SatoriFont[] = [
      { name: "Fraunces", data: frauncesSemiBold, weight: 600, style: "normal" },
      { name: "Fraunces", data: frauncesExtraBold, weight: 800, style: "normal" },
      { name: "Fraunces", data: frauncesBoldItalic, weight: 700, style: "italic" },
      { name: "Instrument Sans", data: instrumentSemiBold, weight: 600, style: "normal" },
      { name: "Instrument Sans", data: instrumentBold, weight: 700, style: "normal" },
      { name: "IBM Plex Mono", data: plexMonoSemiBold, weight: 600, style: "normal" },
    ];

    const renderFlyerPng = async (avatarUrl: string): Promise<ArrayBuffer> => {
      const renderData =
        avatarUrl === (data.avatar_url || "")
          ? data
          : { ...data, avatar_url: avatarUrl };

      const imgRes = new ImageResponse(
        <VotesphereContestantFlyer
          data={renderData}
          branding={branding}
          voteUrl={href}
          displayUrl={displayUrl}
          qr={qr}
        />,
        {
          width,
          height: 1350,
          fonts,
        },
      );
      return await imgRes.arrayBuffer();
    };

    let pngBuffer: ArrayBuffer;
    if (resolvedAvatarUrl) {
      try {
        pngBuffer = await renderFlyerPng(resolvedAvatarUrl);
      } catch (err) {
        console.warn(
          "Portrait render failed; falling back to no-avatar layout:",
          err,
        );
        pngBuffer = await renderFlyerPng("");
      }
    } else {
      pngBuffer = await renderFlyerPng("");
    }

    return new NextResponse(pngBuffer, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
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
