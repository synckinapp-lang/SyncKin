// Tab placeholder — the actual profile screen lives at /profile/[username].
// We intercept the tab press in _layout.tsx and navigate there with the current user's handle.
import { Redirect } from "expo-router";
import { useAuth } from "@/src/auth";

export default function ProfileTab() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/onboarding/landing" />;
  return <Redirect href={`/profile/${user.username}`} />;
}
