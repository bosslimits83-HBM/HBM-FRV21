/* Static host for the Forever 21 replica: the Workers asset layer answers every request
   (/, /help → help.html, ảnh, video). Không có route phía client nên không cần fallback. */
export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
