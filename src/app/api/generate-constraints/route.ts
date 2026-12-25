import { originalApiUnavailable } from "@/lib/server/original-api-unavailable";

export async function POST() {
  return originalApiUnavailable("/api/generate-constraints");
}
