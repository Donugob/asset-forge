import QRCode from "qrcode";

const DEFAULT_VOTE_URL = "https://votesphere.com.ng";

export interface ResolvedVoteUrl {
  href: string;
  displayUrl: string;
}

export interface QrSvgData {
  viewBoxSize: number;
  pathData: string;
}

function tryParseHttpUrl(raw?: string | null): URL | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function isInternalAssetForgeHost(hostname: string, selfHost?: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") {
    return true;
  }
  if (host.startsWith("assetforge.")) {
    return true;
  }
  if (selfHost) {
    const normalizedSelf = selfHost.toLowerCase().split(":")[0];
    if (host === normalizedSelf) return true;
  }
  return false;
}

function formatDisplayUrl(parsed: URL): string {
  const host = parsed.hostname.replace(/^www\./i, "");
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  if (!cleanPath || cleanPath === "/") {
    return host;
  }
  const full = `${host}${cleanPath}`;
  return full.length > 34 ? `${full.slice(0, 31)}…` : full;
}

function normalizeOriginUrl(parsed: URL): URL {
  const host = parsed.hostname.replace(/^www\./i, "");
  return new URL(`${parsed.protocol}//${host}`);
}

/**
 * Resolves the target URL to encode in the contestant flyer's QR code:
 * 1. Explicit `data.vote_url` or `data.url`
 * 2. External incoming HTTP `Referer` or `Origin` header (ignoring Asset Forge itself)
 * 3. Origin of `data.logo_url` (e.g. `https://www.votesphere.com.ng/logo.png` -> `https://votesphere.com.ng`)
 * 4. Fallback `https://votesphere.com.ng`
 */
export function resolveVoteUrl(
  data: Record<string, string>,
  headers?: Headers,
  selfHost?: string,
): ResolvedVoteUrl {
  const explicit =
    tryParseHttpUrl(data.vote_url) || tryParseHttpUrl(data.url);
  if (explicit) {
    return {
      href: explicit.toString(),
      displayUrl: formatDisplayUrl(explicit),
    };
  }

  if (headers) {
    for (const headerName of ["referer", "origin"] as const) {
      const candidate = tryParseHttpUrl(headers.get(headerName));
      if (candidate && !isInternalAssetForgeHost(candidate.hostname, selfHost)) {
        return {
          href: candidate.toString(),
          displayUrl: formatDisplayUrl(candidate),
        };
      }
    }
  }

  const logoOrigin = tryParseHttpUrl(data.logo_url);
  if (
    logoOrigin &&
    !isInternalAssetForgeHost(logoOrigin.hostname, selfHost) &&
    !logoOrigin.hostname.includes("placehold.co") &&
    !logoOrigin.hostname.includes("unsplash.com")
  ) {
    const normalized = normalizeOriginUrl(logoOrigin);
    return {
      href: normalized.toString().replace(/\/$/, ""),
      displayUrl: formatDisplayUrl(normalized),
    };
  }

  const fallback = new URL(DEFAULT_VOTE_URL);
  return {
    href: DEFAULT_VOTE_URL,
    displayUrl: formatDisplayUrl(fallback),
  };
}

/**
 * Generates a single crisp vector SVG path for a scannable QR code (with quiet zone)
 * compatible with `@vercel/og` (Satori).
 */
export function createQrSvgData(text: string): QrSvgData {
  const qr = QRCode.create(text || DEFAULT_VOTE_URL, {
    errorCorrectionLevel: "M",
  });
  const count = qr.modules.size;
  const margin = 2;
  const parts: string[] = [];

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.modules.get(row, col)) {
        parts.push(`M${col + margin} ${row + margin}h1v1h-1z`);
      }
    }
  }

  return {
    viewBoxSize: count + margin * 2,
    pathData: parts.join(""),
  };
}
