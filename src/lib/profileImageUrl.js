function getBackendOrigin(req) {
  const configured =
    process.env.BACKEND_ORIGIN ||
    process.env.API_ORIGIN ||
    process.env.SERVER_ORIGIN ||
    "";
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return req.nextUrl.origin;
}

export function toPublicImageUrl(req, value) {
  if (!value) return null;

  let pathname = String(value).trim();
  try {
    if (/^https?:\/\//i.test(pathname)) {
      pathname = new URL(pathname).pathname;
    }
  } catch {
    // Keep original value if URL parsing fails.
  }

  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  return `${getBackendOrigin(req)}${pathname}`;
}
