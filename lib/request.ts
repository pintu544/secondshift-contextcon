export function fromDemoOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  const url = new URL(request.url);
  // Next.js can use its listener hostname in request.url instead of the Host sent by the browser.
  const host = request.headers.get("host");
  return origin === (host ? `${url.protocol}//${host}` : url.origin);
}
