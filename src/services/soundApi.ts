import { request } from "./httpClient";

export type LibrarySound = {
  id: string;
  title: string;
  durationSeconds: number;
  enabled: boolean;
};

export type SoundPage = { data: LibrarySound[]; nextCursor: string | null };
const path = (admin: boolean) => (admin ? "/admin/sounds" : "/sounds");

export function loadSounds(admin: boolean, q: string, cursor?: string) {
  return request<SoundPage>(path(admin), { query: { q, cursor } });
}

export function loadSoundPreview(id: string, admin: boolean) {
  return request<Blob>(
    path(admin) + "/" + encodeURIComponent(id) + "/preview",
    { responseType: "blob" },
  );
}

export function addSound(title: string, file: File) {
  const body = new FormData();
  body.append("title", title);
  body.append("file", file);
  return request<LibrarySound>(path(true), { method: "POST", body });
}

export function setSoundEnabled(id: string, enabled: boolean) {
  return request<LibrarySound>(path(true) + "/" + encodeURIComponent(id), {
    method: "PATCH",
    body: { enabled },
  });
}
