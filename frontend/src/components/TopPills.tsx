import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export type PillKey = "foryou" | "events" | "groups" | "projects" | "shop";

const PILLS: { key: PillKey; label: string; route: string; icon: any }[] = [
  { key: "foryou", label: "For You", route: "/(tabs)", icon: "sparkles-outline" },
  { key: "events", label: "Events", route: "/(tabs)/events", icon: "calendar-outline" },
  { key: "groups", label: "Groups", route: "/(tabs)/groups", icon: "people-outline" },
  { key: "projects", label: "Projects", route: "/(tabs)/projects", icon: "rocket-outline" },
  { key: "shop", label: "Shop", route: "/(tabs)/marketplace", icon: "storefront-outline" },
];

export function TopPills({ active }: { active: PillKey }) {
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {PILLS.map((p) => {
          const isActive = p.key === active;
          return (
            <Pressable
              key={p.key}
              testID={`toppill-${p.key}`}
              onPress={() => {
                if (isActive) return;
                // Replace so back stack stays clean while swapping top sections
                router.replace(p.route as any);
              }}
              style={[styles.pill, isActive && styles.pillActive]}
              hitSlop={6}
            >
              <Ionicons
                name={p.icon}
                size={14}
                color={isActive ? Colors.inverse : Colors.text}
              />
              <Text style={[styles.txt, isActive && styles.txtActive]}>{p.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Colors.bg, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  row: { paddingHorizontal: Spacing.md, paddingVertical: 8, alignItems: "center", gap: Spacing.sm },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
    minHeight: 36,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  txt: { ...Type.captionMed, color: Colors.text },
  txtActive: { color: Colors.inverse },
});
