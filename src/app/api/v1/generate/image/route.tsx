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

function renderImageTemplate(
  payload: GeneratePayload,
  headers: Headers,
  selfHost: string,
): ImageResponse {
  const { template_id, branding, data } = payload;
  const width = 1080;

  if (template_id === "votesphere_contestant") {
    const { href, displayUrl } = resolveVoteUrl(data, headers, selfHost);
    const qr = createQrSvgData(href);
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
        data={data}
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

    return renderImageTemplate(result.data, req.headers, req.nextUrl.host);
  } catch (error: unknown) {
    console.error("Image Generation Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
