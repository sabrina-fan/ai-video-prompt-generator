export function originalApiUnavailable(endpoint: string): Response {
  return Response.json(
    {
      success: false,
      code: "ORIGINAL_PROMPT_UNAVAILABLE",
      error:
        "原始服务端提示词未包含在公开证据中，此接口未实现，避免返回伪造内容。",
      endpoint,
    },
    { status: 501 },
  );
}
