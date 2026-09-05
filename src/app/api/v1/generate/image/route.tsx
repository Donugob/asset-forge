import { NextResponse, NextRequest } from "next/server";
import { generatePayloadSchema } from "@/lib/schema";
import { ImageResponse } from "@vercel/og";
import { SocialFlyer } from "@/templates/image/SocialFlyer";
import { SquarePitchFlyer } from "@/templates/image/SquarePitchFlyer";
import { VotesphereContestantFlyer } from "@/templates/image/VotesphereContestantFlyer";
import { validateApiKey } from "@/lib/api-auth";
import fs from "fs";
import path from "path";

export const runtime = 'nodejs';

// In Node.js, we can synchronously read the font directly from the filesystem into memory at cold boot.
// This completely avoids any network fetching or Edge bundle limit problems.
const fontBold = fs.readFileSync(path.join(process.cwd(), 'public/fonts/Montserrat-Bold.ttf'));
const fontRegular = fs.readFileSync(path.join(process.cwd(), 'public/fonts/Montserrat-Regular.ttf'));

export async function POST(req: NextRequest) {
  try {
    const authError = await validateApiKey(req);
    if (authError) return authError;

    const json = await req.json();
    
    // Strict Payload Validation
    const result = generatePayloadSchema.safeParse(json);
    if (!result.success) {
      return NextResponse.json({ error: "Invalid payload", details: result.error.issues }, { status: 400 });
    }

    const { template_id, branding, data } = result.data;

    let element;
    let width = 1080;
    let height = 1080;

    if (template_id === "vertical_pitch") {
      element = <SquarePitchFlyer data={data} branding={branding} />;
    } else if (template_id === "votesphere_contestant") {
      element = <VotesphereContestantFlyer data={data} branding={branding} />;
    } else {
      element = <SocialFlyer data={data} branding={branding} />;
    }

    const imageResponse = new ImageResponse(element, {
      width,
      height,
      fonts: [
        { name: "Inter", data: fontBold, weight: 700, style: "normal" },
        { name: "Inter", data: fontRegular, weight: 400, style: "normal" },
      ],
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      }
    });

    return imageResponse;

  } catch (error: unknown) {
    console.error("Image Generation Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
