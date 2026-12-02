/* Static host for the Forever 21 replica: the Workers asset layer answers every request
   (/, /help → help.html, ảnh, video). Không có route phía client nên không cần fallback.

   Cache: HTML trả no-cache để mỗi lần F5 là hỏi lại bản mới nhất (trình duyệt vẫn dùng
   304 khi chưa đổi). Mọi .js/.css trong gói đã được publish.sh gắn ?v=<hash nội dung>,
   nên file có ?v= giữ được cache 1 năm mà vẫn đổi ngay khi nội dung đổi. */
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 200) return response;

    const type = (response.headers.get("content-type") || "").toLowerCase();
    const stamped = new URL(request.url).searchParams.has("v");
    const headers = new Headers(response.headers);
    if (type.startsWith("text/html")) {
      headers.set("cache-control", "no-cache");
    } else if (stamped) {
      headers.set("cache-control", "public, max-age=31536000, immutable");
    } else {
      headers.set("cache-control", "public, max-age=3600");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: headers
    });
  }
};
