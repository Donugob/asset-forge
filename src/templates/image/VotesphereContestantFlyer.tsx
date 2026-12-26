import { fitFrauncesNameSize, formatContestantName } from "@/lib/typography";
import { createQrSvgData, type QrSvgData } from "@/lib/qr";

// Programme Cover (#FFFFFF) fixed brand palette — intentionally overrides any
// legacy `branding.primary_color` / `branding.background_color` passed by callers.
const PALETTE = {
  ground: "#FFFFFF",
  ink: "#16141A",
  brassDeep: "#876015",
  brassMark: "#C8922E",
  brassBright: "#E0A94A",
  watermark: "#F4EBD8",
  photoBg: "#1E1A16",
} as const;

const VOTESPHERE_SPHERE_PATHS = [
  "M 4.43 56.25 L 21.00 56.25 L 21.65 56.23 L 22.26 56.18 L 22.83 56.10 L 23.36 55.98 L 23.86 55.84 L 24.32 55.67 L 24.77 55.47 L 25.18 55.24 L 25.59 54.98 L 25.97 54.69 L 26.35 54.36 L 26.71 54.00 L 27.07 53.59 L 27.42 53.13 L 27.76 52.62 L 28.09 52.06 L 43.35 24.32 L 43.89 23.40 L 44.48 22.52 L 45.11 21.68 L 45.80 20.89 L 46.53 20.16 L 47.31 19.48 L 48.13 18.86 L 49.00 18.30 L 49.90 17.81 L 50.84 17.39 L 51.82 17.03 L 52.81 16.75 L 53.83 16.53 L 54.87 16.37 L 55.93 16.28 L 57.00 16.25 L 81.26 16.25 A 46 46 0 0 0 4.43 56.25 Z",
  "M 6.10 63.75 L 21.00 63.75 L 22.07 63.72 L 23.13 63.63 L 24.17 63.47 L 25.19 63.25 L 26.18 62.97 L 27.16 62.61 L 28.10 62.19 L 29.00 61.70 L 29.87 61.14 L 30.69 60.52 L 31.47 59.84 L 32.20 59.11 L 32.89 58.32 L 33.52 57.48 L 34.11 56.60 L 34.65 55.68 L 49.91 27.94 L 50.24 27.38 L 50.58 26.87 L 50.93 26.41 L 51.29 26.00 L 51.65 25.64 L 52.03 25.31 L 52.41 25.02 L 52.82 24.76 L 53.23 24.53 L 53.68 24.33 L 54.14 24.16 L 54.64 24.02 L 55.17 23.90 L 55.74 23.82 L 56.35 23.77 L 57.00 23.75 L 87.77 23.75 A 46 46 0 0 1 93.90 36.25 L 79.00 36.25 L 77.93 36.28 L 76.87 36.37 L 75.83 36.53 L 74.81 36.75 L 73.82 37.03 L 72.84 37.39 L 71.90 37.81 L 71.00 38.30 L 70.13 38.86 L 69.31 39.48 L 68.53 40.16 L 67.80 40.89 L 67.11 41.68 L 66.48 42.52 L 65.89 43.40 L 65.35 44.32 L 50.09 72.06 L 49.76 72.62 L 49.42 73.13 L 49.07 73.59 L 48.71 74.00 L 48.35 74.36 L 47.97 74.69 L 47.59 74.98 L 47.18 75.24 L 46.77 75.47 L 46.32 75.67 L 45.86 75.84 L 45.36 75.98 L 44.83 76.10 L 44.26 76.18 L 43.65 76.23 L 43.00 76.25 L 12.23 76.25 A 46 46 0 0 1 6.10 63.75 Z",
  "M 18.74 83.75 L 43.00 83.75 L 44.07 83.72 L 45.13 83.63 L 46.17 83.47 L 47.19 83.25 L 48.18 82.97 L 49.16 82.61 L 50.10 82.19 L 51.00 81.70 L 51.87 81.14 L 52.69 80.52 L 53.47 79.84 L 54.20 79.11 L 54.89 78.32 L 55.52 77.48 L 56.11 76.60 L 56.65 75.68 L 71.91 47.94 L 72.24 47.38 L 72.58 46.87 L 72.93 46.41 L 73.29 46.00 L 73.65 45.64 L 74.03 45.31 L 74.41 45.02 L 74.82 44.76 L 75.23 44.53 L 75.68 44.33 L 76.14 44.16 L 76.64 44.02 L 77.17 43.90 L 77.74 43.82 L 78.35 43.77 L 79.00 43.75 L 95.57 43.75 A 46 46 0 0 1 18.74 83.75 Z",
] as const;

const VotesphereSphereMark = ({
  size,
  fill,
}: {
  size: number;
  fill: string;
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 100 100"
    width={size}
    height={size}
    fill="none"
  >
    {VOTESPHERE_SPHERE_PATHS.map((d, index) => (
      <path key={index} d={d} fill={fill} />
    ))}
  </svg>
);

export interface VotesphereContestantFlyerProps {
  data: Record<string, string>;
  branding?: Record<string, string | undefined>;
  voteUrl?: string;
  displayUrl?: string;
  qr?: QrSvgData;
}

function splitProgrammeName(rawName: string): string[] {
  const lines = formatContestantName(rawName || "Adaeze Okafor");
  if (lines.length === 1) {
    const trimmed = lines[0].trim();
    const lastSpace = trimmed.lastIndexOf(" ");
    if (lastSpace > 0) {
      return [trimmed.slice(0, lastSpace), trimmed.slice(lastSpace + 1)];
    }
  }
  return lines;
}

export const VotesphereContestantFlyer = ({
  data,
  // Intentionally unused: this template enforces Votesphere's Programme Cover palette
  // even if callers send legacy primary/background colours.
  branding: _branding,
  voteUrl,
  displayUrl,
  qr,
}: VotesphereContestantFlyerProps) => {
  void _branding;

  const avatarUrl = data.avatar_url?.trim() || "";
  const brandName = data.brand_name?.trim() || "Votesphere";
  const category = data.title?.trim() || "Student of the Year";
  const rawEventName = data.event_name?.trim() || "LAWSA Awards 2026";
  const showEventLine =
    Boolean(rawEventName) &&
    rawEventName.toLowerCase() !== category.toLowerCase();

  const resolvedHref = voteUrl || "https://votesphere.com.ng";
  const resolvedDisplayUrl = displayUrl || "votesphere.com.ng";
  const qrData = qr || createQrSvgData(resolvedHref);

  const nameLines = splitProgrammeName(data.recipient_name || "Adaeze Okafor");

  // Full-canvas typographic Programme Cover (Watermark Edition) when no avatar is provided
  if (!avatarUrl) {
    const noAvatarNameMetrics = fitFrauncesNameSize(nameLines, {
      maxWidth: 944,
      minSize: 36,
      maxSize: 134,
      letterSpacingRatio: -0.022,
    });
    const noAvatarCategoryFontSize = category.length > 36 ? 40 : 48;
    const noAvatarCategoryLineHeight = category.length > 36 ? 50 : 58;
    const noAvatarCtaUrlFontSize = Math.max(
      18,
      Math.min(28, Math.floor(512 / (Math.max(1, resolvedDisplayUrl.length) * 0.62))),
    );

    return (
      <div
        style={{
          display: "flex",
          width: "1080px",
          height: "1350px",
          backgroundColor: PALETTE.ground,
          color: PALETTE.ink,
          fontFamily: '"Instrument Sans", sans-serif',
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Subtle Votesphere Sphere Watermark bleeding off top-right */}
        <div
          style={{
            position: "absolute",
            left: "600px",
            top: "-110px",
            width: "600px",
            height: "600px",
            display: "flex",
          }}
        >
          <VotesphereSphereMark size={600} fill={PALETTE.watermark} />
        </div>

        {/* Full-Width Safe Editorial Column (64px margins all around) */}
        <div
          style={{
            position: "absolute",
            left: "64px",
            top: "64px",
            width: "952px",
            height: "1222px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Top Brand Lockup */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "48px",
                height: "48px",
                marginRight: "14px",
              }}
            >
              <VotesphereSphereMark size={48} fill={PALETTE.brassMark} />
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: '"Fraunces", serif',
                fontSize: "38px",
                fontWeight: 600,
                lineHeight: "42px",
                letterSpacing: "-1px",
                color: PALETTE.ink,
              }}
            >
              {brandName}
            </div>
          </div>

          {/* Center Hero Nominee Block */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: '"IBM Plex Mono", monospace',
                fontSize: "26px",
                fontWeight: 600,
                lineHeight: "32px",
                letterSpacing: "3px",
                color: PALETTE.brassDeep,
                marginBottom: "28px",
              }}
            >
              OFFICIAL NOMINEE
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                maxWidth: "952px",
                marginBottom: "34px",
              }}
            >
              {nameLines.map((line, idx) => {
                const isItalicSurname =
                  nameLines.length > 1 && idx === nameLines.length - 1;
                return (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      maxWidth: "100%",
                      wordBreak: "break-word",
                      fontFamily: '"Fraunces", serif',
                      fontSize: `${noAvatarNameMetrics.fontSize}px`,
                      fontWeight: isItalicSurname ? 700 : 800,
                      fontStyle: isItalicSurname ? "italic" : "normal",
                      lineHeight: `${noAvatarNameMetrics.lineHeight}px`,
                      letterSpacing: noAvatarNameMetrics.letterSpacing,
                      color: isItalicSurname ? PALETTE.brassDeep : PALETTE.ink,
                    }}
                  >
                    {line}
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                width: "160px",
                height: "6px",
                backgroundColor: PALETTE.ink,
                marginBottom: "32px",
              }}
            />

            <div
              style={{
                display: "flex",
                fontFamily: '"Instrument Sans", sans-serif',
                fontSize: `${noAvatarCategoryFontSize}px`,
                fontWeight: 700,
                lineHeight: `${noAvatarCategoryLineHeight}px`,
                letterSpacing: "-0.8px",
                color: PALETTE.ink,
                marginBottom: showEventLine ? "14px" : "0px",
              }}
            >
              {category}
            </div>

            {showEventLine && (
              <div
                style={{
                  display: "flex",
                  fontFamily: '"Instrument Sans", sans-serif',
                  fontSize: "32px",
                  fontWeight: 600,
                  lineHeight: "42px",
                  color: PALETTE.brassDeep,
                }}
              >
                {rawEventName}
              </div>
            )}
          </div>

          {/* Bottom Full-Width Action & Scannable QR Band */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "100%",
                height: "4px",
                backgroundColor: PALETTE.ink,
                marginBottom: "40px",
              }}
            />

            <div
              style={{
                display: "flex",
                flexDirection: "row",
                width: "100%",
                height: "288px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  width: "604px",
                  height: "288px",
                  backgroundColor: PALETTE.ink,
                  padding: "40px 44px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontFamily: '"IBM Plex Mono", monospace',
                    fontSize: "24px",
                    fontWeight: 600,
                    lineHeight: "30px",
                    letterSpacing: "2px",
                    color: PALETTE.brassBright,
                  }}
                >
                  CAST YOUR VERIFIED VOTE
                </div>
                <div
                  style={{
                    display: "flex",
                    fontFamily: '"Fraunces", serif',
                    fontSize: "56px",
                    fontWeight: 800,
                    lineHeight: "62px",
                    letterSpacing: "-1.5px",
                    color: PALETTE.ground,
                  }}
                >
                  Vote for me →
                </div>
                <div
                  style={{
                    display: "flex",
                    fontFamily: '"IBM Plex Mono", monospace',
                    fontSize: `${noAvatarCtaUrlFontSize}px`,
                    fontWeight: 600,
                    lineHeight: "34px",
                    color: PALETTE.brassBright,
                  }}
                >
                  {resolvedDisplayUrl}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  width: "312px",
                  height: "288px",
                  marginLeft: "36px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: "192px",
                    height: "192px",
                    backgroundColor: PALETTE.ground,
                    border: `4px solid ${PALETTE.ink}`,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox={`0 0 ${qrData.viewBoxSize} ${qrData.viewBoxSize}`}
                    width="172"
                    height="172"
                    fill="none"
                  >
                    <rect
                      width={qrData.viewBoxSize}
                      height={qrData.viewBoxSize}
                      fill={PALETTE.ground}
                    />
                    <path d={qrData.pathData} fill={PALETTE.ink} />
                  </svg>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontFamily: '"Instrument Sans", sans-serif',
                      fontSize: "30px",
                      fontWeight: 700,
                      lineHeight: "36px",
                      color: PALETTE.ink,
                    }}
                  >
                    Scan to vote
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontFamily: '"Instrument Sans", sans-serif',
                      fontSize: "24px",
                      fontWeight: 600,
                      lineHeight: "32px",
                      color: PALETTE.brassDeep,
                    }}
                  >
                    Instant &amp; verified
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Standard 50/50 Programme Cover when a contestant portrait avatar_url is present
  const portraitNameMetrics = fitFrauncesNameSize(nameLines, {
    maxWidth: 444,
    minSize: 24,
    maxSize: 86,
    letterSpacingRatio: -0.02,
  });

  const ctaUrlFontSize = Math.max(
    16,
    Math.min(24, Math.floor(392 / (Math.max(1, resolvedDisplayUrl.length) * 0.62))),
  );

  return (
    <div
      style={{
        display: "flex",
        width: "1080px",
        height: "1350px",
        backgroundColor: PALETTE.ground,
        color: PALETTE.ink,
        fontFamily: '"Instrument Sans", sans-serif',
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Left Editorial Column (448px wide, 60px/64px safe margins) */}
      <div
        style={{
          position: "absolute",
          left: "60px",
          top: "64px",
          width: "448px",
          height: "1222px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Top Brand Lockup: New 3-path Brass Sphere SVG mark + Fraunces wordmark */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              width: "46px",
              height: "46px",
              marginRight: "14px",
            }}
          >
            <VotesphereSphereMark size={46} fill={PALETTE.brassMark} />
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: '"Fraunces", serif',
              fontSize: "34px",
              fontWeight: 600,
              lineHeight: "36px",
              letterSpacing: "-1px",
              color: PALETTE.ink,
            }}
          >
            {brandName}
          </div>
        </div>

        {/* Middle Editorial Nominee Block */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: "24px",
              fontWeight: 600,
              letterSpacing: "2px",
              color: PALETTE.brassDeep,
              marginBottom: "22px",
            }}
          >
            OFFICIAL NOMINEE
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              maxWidth: "448px",
              marginBottom: "24px",
            }}
          >
            {nameLines.map((line, idx) => {
              const isItalicSurname =
                nameLines.length > 1 && idx === nameLines.length - 1;
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    maxWidth: "100%",
                    wordBreak: "break-word",
                    fontFamily: '"Fraunces", serif',
                    fontSize: `${portraitNameMetrics.fontSize}px`,
                    fontWeight: isItalicSurname ? 700 : 800,
                    fontStyle: isItalicSurname ? "italic" : "normal",
                    lineHeight: `${portraitNameMetrics.lineHeight}px`,
                    letterSpacing: portraitNameMetrics.letterSpacing,
                    color: isItalicSurname ? PALETTE.brassDeep : PALETTE.ink,
                  }}
                >
                  {line}
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              width: "120px",
              height: "5px",
              backgroundColor: PALETTE.ink,
              marginBottom: "24px",
            }}
          />

          <div
            style={{
              display: "flex",
              fontFamily: '"Instrument Sans", sans-serif',
              fontSize: "34px",
              fontWeight: 700,
              lineHeight: "42px",
              color: PALETTE.ink,
              marginBottom: showEventLine ? "14px" : "0px",
            }}
          >
            {category}
          </div>

          {showEventLine && (
            <div
              style={{
                display: "flex",
                fontFamily: '"Instrument Sans", sans-serif',
                fontSize: "26px",
                fontWeight: 600,
                lineHeight: "34px",
                color: PALETTE.brassDeep,
              }}
            >
              {rawEventName}
            </div>
          )}
        </div>

        {/* Bottom Action & Scannable QR Block */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              backgroundColor: PALETTE.ink,
              padding: "26px 28px",
              marginBottom: "22px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: '"Fraunces", serif',
                fontSize: "34px",
                fontWeight: 800,
                lineHeight: "38px",
                letterSpacing: "-1px",
                color: PALETTE.ground,
                marginBottom: "8px",
              }}
            >
              Vote for me →
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: '"IBM Plex Mono", monospace',
                fontSize: `${ctaUrlFontSize}px`,
                fontWeight: 600,
                lineHeight: "28px",
                color: PALETTE.brassBright,
              }}
            >
              {resolvedDisplayUrl}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "96px",
                height: "96px",
                backgroundColor: PALETTE.ground,
                border: `3px solid ${PALETTE.ink}`,
                marginRight: "18px",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox={`0 0 ${qrData.viewBoxSize} ${qrData.viewBoxSize}`}
                width="90"
                height="90"
                fill="none"
              >
                <rect
                  width={qrData.viewBoxSize}
                  height={qrData.viewBoxSize}
                  fill={PALETTE.ground}
                />
                <path d={qrData.pathData} fill={PALETTE.ink} />
              </svg>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontFamily: '"Instrument Sans", sans-serif',
                fontSize: "24px",
                fontWeight: 700,
                lineHeight: "32px",
                color: PALETTE.ink,
              }}
            >
              <div style={{ display: "flex" }}>Scan to cast your</div>
              <div style={{ display: "flex" }}>verified vote</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Full-Height Edge-Bleed Contestant Portrait (540 x 1222) */}
      <div
        style={{
          position: "absolute",
          left: "540px",
          top: "64px",
          width: "540px",
          height: "1222px",
          backgroundColor: PALETTE.photoBg,
          borderTop: `4px solid ${PALETTE.ink}`,
          borderLeft: `4px solid ${PALETTE.ink}`,
          borderBottom: `4px solid ${PALETTE.ink}`,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={data.recipient_name || "Contestant"}
          style={{
            width: "536px",
            height: "1214px",
            objectFit: "cover",
            objectPosition: "top center",
          }}
        />
      </div>
    </div>
  );
};
