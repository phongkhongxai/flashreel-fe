export function searchFilters(params: URLSearchParams) {
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    hashtag: params.get("hashtag") || undefined,
    soundId: params.get("soundId") || undefined,
  };
}

export function searchReelPath(id: string, params: URLSearchParams) {
  const query = params.toString();
  return "/search/reels/" + encodeURIComponent(id) + (query ? "?" + query : "");
}
