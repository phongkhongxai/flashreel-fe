export function requestErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return {};
  return {
    message:
      "message" in error && typeof error.message === "string"
        ? error.message
        : undefined,
    status:
      "status" in error && typeof error.status === "number"
        ? error.status
        : undefined,
    code:
      "code" in error && typeof error.code === "number"
        ? error.code
        : undefined,
  };
}
