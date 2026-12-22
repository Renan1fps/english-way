// Test helper: the shape openapi-fetch resolves to.
export const apiResult = (data: unknown, status = 200) => ({
  data: status < 400 ? data : undefined,
  error: status < 400 ? undefined : data,
  response: new Response(null, { status: status === 204 ? 200 : status }),
});
