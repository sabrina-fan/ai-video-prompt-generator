import { handleCompatApiRequest } from "@/lib/server/compat-ai/route-handler";

export async function POST(request: Request) {
  return handleCompatApiRequest("constraints", request);
}
