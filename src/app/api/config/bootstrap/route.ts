import { buildSampleBootstrap } from "@/lib/sample-config";

export const runtime = "nodejs";

export function GET() {
  return Response.json(buildSampleBootstrap(), {
    headers: {
      "cache-control": "no-store",
    },
  });
}

