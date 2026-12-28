import { NextRequest, NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const hopByHopHeaders = ["connection", "content-encoding", "content-length", "transfer-encoding"];

async function proxy(request: NextRequest, context: RouteContext) {
  const apiOrigin = process.env.ATTENDANCE_API_URL;
  if (!apiOrigin) {
    return NextResponse.json({ detail: "The attendance API service binding is unavailable." }, { status: 503 });
  }

  const { path } = await context.params;
  const target = new URL(`/api/${path.map(encodeURIComponent).join("/")}`, apiOrigin);
  target.search = request.nextUrl.search;

  const headers = new Headers(request.headers);
  for (const header of [...hopByHopHeaders, "host"]) headers.delete(header);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual"
    });
  } catch {
    return NextResponse.json({ detail: "The attendance API could not be reached." }, { status: 502 });
  }

  const responseHeaders = new Headers(upstream.headers);
  for (const header of hopByHopHeaders) responseHeaders.delete(header);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders
  });
}

export const dynamic = "force-dynamic";
export const GET = proxy;
export const HEAD = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
