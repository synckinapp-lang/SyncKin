// This route exists only to register the "create" tab in expo-router.
// Pressing the "+" tab opens the CreateSheet modal (handled in (tabs)/_layout.tsx).
// If somebody lands here directly, route them back to the feed and open the sheet.
import { useEffect } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { useCreateSheet } from "@/src/createSheet";
import { Colors } from "@/src/theme";

export default function CreateRoute() {
  const createSheet = useCreateSheet();
  useEffect(() => {
    router.replace("/(tabs)");
    setTimeout(() => createSheet.open(), 150);
  }, [createSheet]);
  return <View style={{ flex: 1, backgroundColor: Colors.bg }} />;
}
