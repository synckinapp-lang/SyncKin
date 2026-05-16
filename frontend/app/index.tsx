import { Redirect } from "expo-router";
import { useAuth } from "@/src/auth";

export default function Index() {
  const { user, loading } = useAuth();
  // While auth check is in flight, treat as not-logged-in so we go to landing immediately.
  if (loading || !user) return <Redirect href="/onboarding/landing" />;
  return <Redirect href="/(tabs)" />;
}
