import { useEffect, useRef } from "react";

export default function useMixPlayback(
  video: React.RefObject<HTMLVideoElement | null>,
  audio: React.RefObject<HTMLAudioElement | null>,
  url: string | undefined,
  originalVolume: number,
  musicVolume: number,
) {
  const graph = useRef<{ context: AudioContext; original: GainNode; music: GainNode } | null>(null);
  const gains = useRef({ originalVolume, musicVolume });

  useEffect(() => {
    gains.current = { originalVolume, musicVolume };
    if (graph.current) {
      graph.current.original.gain.value = originalVolume / 100;
      graph.current.music.gain.value = musicVolume / 100;
    } else {
      if (video.current) video.current.volume = originalVolume / 100;
      if (audio.current) audio.current.volume = musicVolume / 100;
    }
  }, [video, audio, originalVolume, musicVolume]);

  useEffect(() => {
    if (!url) return;
    const picture = video.current;
    const track = audio.current;
    if (!picture || !track) return;
    let active = true;
    function sync(force = false) {
      if (!picture || !track) return;
      if (!track.duration || !Number.isFinite(track.duration)) return;
      const position = picture.currentTime % track.duration;
      if (force || Math.abs(track.currentTime - position) > 0.25)
        track.currentTime = position;
      track.playbackRate = picture.playbackRate;
    }
    function play() {
      sync(true);
      if (picture && track && !picture.paused && active) void track.play().catch(() => {});
    }
    const pause = () => track.pause();
    const seek = () => sync(true);
    const align = () => sync();
    picture.addEventListener("play", play);
    picture.addEventListener("playing", play);
    picture.addEventListener("pause", pause);
    picture.addEventListener("waiting", pause);
    picture.addEventListener("ended", pause);
    picture.addEventListener("seeked", seek);
    picture.addEventListener("timeupdate", align);
    picture.addEventListener("ratechange", align);
    track.addEventListener("loadedmetadata", play);
    if (!picture.paused) play();
    return () => {
      active = false;
      pause();
      picture.removeEventListener("play", play);
      picture.removeEventListener("playing", play);
      picture.removeEventListener("pause", pause);
      picture.removeEventListener("waiting", pause);
      picture.removeEventListener("ended", pause);
      picture.removeEventListener("seeked", seek);
      picture.removeEventListener("timeupdate", align);
      picture.removeEventListener("ratechange", align);
      track.removeEventListener("loadedmetadata", play);
    };
  }, [audio, url, video]);

  useEffect(
    () => () => {
      void graph.current?.context.close();
    },
    [],
  );

  return function enableMix() {
    if (!url || !video.current || !audio.current || !window.AudioContext)
      return;
    if (!graph.current) {
      const context = new AudioContext();
      const original = context.createGain();
      const music = context.createGain();
      context
        .createMediaElementSource(video.current)
        .connect(original)
        .connect(context.destination);
      context
        .createMediaElementSource(audio.current)
        .connect(music)
        .connect(context.destination);
      video.current.volume = 1;
      audio.current.volume = 1;
      original.gain.value = gains.current.originalVolume / 100;
      music.gain.value = gains.current.musicVolume / 100;
      graph.current = { context, original, music };
    }
    void graph.current.context.resume().catch(() => {});
  };
}
