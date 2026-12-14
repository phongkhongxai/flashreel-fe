// Do not retry a failed POST: the server may have counted it before a timeout.
export async function trackViewOnce(videoId: string, viewed: Set<string>, api: { recordView: (id: string) => Promise<unknown>; playback: (id: string) => Promise<{ views: number } | undefined> }) {
  if (viewed.has(videoId)) return undefined;
  viewed.add(videoId);
  await api.recordView(videoId);
  const playback = await api.playback(videoId);
  return playback?.views;
}
