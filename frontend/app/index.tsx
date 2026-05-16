import { Redirect } from "expo-router";
import { useAuth } from "@/src/auth";
import Landing from "./onboarding/landing";

export default function Index() {
  const { user, loading } = useAuth();
  // Logged-in users go to the tabs.
  if (!loading && user) return <Redirect href="/(tabs)" />;
  // Everyone else sees the Landing screen at the root URL — no blank flash.
  return <Landing />;
}
