import { useState } from "react";
import { useNavigate } from "react-router-dom";
function useProfile({ user }: { user: { name: string; avatar?: string } | null }) {
  const nav = useNavigate(),
    [name, setName] = useState(user?.name || ""),
    [avatar, setAvatar] = useState<File | null>(null),
    [edit, setEdit] = useState(false);
  return {
    nav,
    name,
    setName,
    avatar,
    setAvatar,
    edit,
    setEdit,
  };
}
export default useProfile;
