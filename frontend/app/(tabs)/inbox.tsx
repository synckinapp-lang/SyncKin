import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Section = "all" | "mentions" | "messages";

export default function Inbox() {
  const [section, setSection] = useState<Section>("all");
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="inbox-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Inbox</Text>
        <Pressable hitSlop={8} testID="inbox-settings">
          <Ionicons name="settings-outline" size={22} color={Colors.text} />
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        <Tab label="All activity" active={section === "all"} onPress={() => setSection("all")} testID="inbox-tab-all" />
        <Tab label="Mentions" active={section === "mentions"} onPress={() => setSection("mentions")} testID="inbox-tab-mentions" />
        <Tab label="Messages" active={section === "messages"} onPress={() => setSection("messages")} testID="inbox-tab-messages" />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.empty} testID="inbox-empty">
          <View style={styles.bubble}>
            <Ionicons
              name={section === "messages" ? "chatbubbles-outline" : "notifications-outline"}
              size={36}
              color={Colors.primary}
            />
          </View>
          <Text style={styles.eyebrow}>QUIET FOR NOW</Text>
          <Text style={styles.heading}>
            {section === "messages" ? "No messages yet" : section === "mentions" ? "No mentions yet" : "You're all caught up"}
          </Text>
          <Text style={styles.body}>
            {section === "messages"
              ? "Direct messages from your friends will appear here. We'll keep it private."
              : section === "mentions"
              ? "When someone @ mentions you, replies, or RSVPs to your event, you'll see it here."
              : "RSVPs, replies, group activity, and DMs will collect here so you don't miss anything important."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tab({ label, active, onPress, testID }: any) {
  return (
    <Pressable onPress={onPress} testID={testID} style={[styles.tabBtn, active && styles.tabBtnActive]}>
      <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { ...Type.h1, color: Colors.text },
  tabRow: { flexDirection: "row", paddingHorizontal: Spacing.lg, gap: Spacing.sm, marginBottom: Spacing.sm },
  tabBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
    minHeight: 36,
    justifyContent: "center",
  },
  tabBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabTxt: { ...Type.captionMed, color: Colors.text },
  tabTxtActive: { color: Colors.inverse },
  scroll: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, paddingBottom: Spacing.xxl },
  empty: { alignItems: "center", gap: Spacing.sm, paddingTop: Spacing.xl },
  bubble: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center",
    marginBottom: Spacing.md,
  },
  eyebrow: { ...Type.label, color: Colors.primary },
  heading: { ...Type.h2, color: Colors.text, textAlign: "center" },
  body: { ...Type.body, color: Colors.textMuted, textAlign: "center", marginTop: Spacing.sm, paddingHorizontal: Spacing.md },
});
