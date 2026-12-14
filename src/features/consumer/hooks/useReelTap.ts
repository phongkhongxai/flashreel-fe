import { useEffect, useRef } from "react";

const doubleTapMs = 280;
const swipeDistance = 14;
const doubleTapDistance = 42;

export type TapPosition = { x: number; y: number };
type Pointer = React.PointerEvent<HTMLDivElement>;
const distance = (event: Pointer, tap: TapPosition) =>
  Math.hypot(event.clientX - tap.x, event.clientY - tap.y);

export default function useReelTap(videoId: string, onSingleTap: () => void, onDoubleTap: (position: TapPosition) => void) {
  const contact = useRef<(TapPosition & { id: number; time: number }) | null>(null);
  const pending = useRef<(TapPosition & { timer: ReturnType<typeof setTimeout>; time: number }) | null>(null);

  function cancel() {
    clearTimeout(pending.current?.timer);
    pending.current = null;
    contact.current = null;
  }

  useEffect(() => cancel, [videoId]);

  function onPointerDown(event: Pointer) {
    if (!event.isPrimary) {
      if (event.pointerType === "touch") cancel();
      return;
    }
    if (event.button !== 0) return;
    if (!(event.target instanceof Element) || !event.target.closest("[data-reel-tap-surface]")) return;
    contact.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    };
  }

  function onPointerMove(event: Pointer) {
    const tap = contact.current;
    if (tap?.id === event.pointerId && distance(event, tap) > swipeDistance)
      cancel();
  }

  function onPointerUp(event: Pointer) {
    const tap = contact.current;
    if (tap?.id !== event.pointerId) return;
    contact.current = null;
    if (
      distance(event, tap) > swipeDistance ||
      event.timeStamp - tap.time > doubleTapMs
    )
      return;

    const first = pending.current;
    clearTimeout(first?.timer);
    if (
      first &&
      event.timeStamp - first.time <= doubleTapMs &&
      distance(event, first) <= doubleTapDistance
    ) {
      pending.current = null;
      const rect = event.currentTarget.getBoundingClientRect();
      onDoubleTap({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
      return;
    }
    if (first) onSingleTap();
    pending.current = {
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      timer: setTimeout(() => {
        pending.current = null;
        onSingleTap();
      }, doubleTapMs),
    };
  }

  return { cancel, onPointerDown, onPointerMove, onPointerUp };
}
