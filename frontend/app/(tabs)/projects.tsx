import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { TopPills } from "@/src/components/TopPills";

export default function Projects() {
  const toast = useToast();
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="projects-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Projects</Text>
      </View>
      <TopPills active="projects" />
      <View style={styles.box}>
        <View style={styles.bubble}>
          <Ionicons name="rocket-outline" size={32} color={Colors.primary} />
        </View>
        <Text style={styles.eyebrow}>COMING SOON</Text>
        <Text style={styles.title2}>Projects launching soon</Text>
        <Text style={styles.body}>
          Document what you&apos;re building, share updates, and (optionally) invite contributors or run a PayPal fundraiser — entirely on your terms.
        </Text>
        <Pressable
          testID="notify-projects"
          onPress={() => toast("success", "We'll let you know when Projects goes live.")}
          style={styles.notifyBtn}
        >
          <Ionicons name="notifications-outline" size={16} color={Colors.inverse} />
          <Text style={styles.notifyTxt}>Notify me</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { ...Type.h1, color: Colors.text },
  box: { flex: 1, alignItems: "center", justifyContent: "center", padding: Spacing.lg, gap: Spacing.sm },
  bubble: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: Spacing.md },
  eyebrow: { ...Type.label, color: Colors.primary },
  title2: { ...Type.h2, color: Colors.text, textAlign: "center" },
  body: { ...Type.body, color: Colors.textMuted, textAlign: "center", marginTop: Spacing.sm, paddingHorizontal: Spacing.md },
  notifyBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: Spacing.lg, paddingVertical: 12,
    borderRadius: Radius.pill, backgroundColor: Colors.primary,
    marginTop: Spacing.lg, minHeight: 44,
  },
  notifyTxt: { ...Type.bodySemi, color: Colors.inverse },
});
