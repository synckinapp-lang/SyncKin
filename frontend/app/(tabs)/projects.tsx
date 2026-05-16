import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Projects() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="projects-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Projects</Text>
      </View>
      <View style={styles.box}>
        <View style={styles.bubble}>
          <Ionicons name="rocket-outline" size={32} color={Colors.primary} />
        </View>
        <Text style={styles.eyebrow}>COMING SOON</Text>
        <Text style={styles.title2}>Projects launching soon</Text>
        <Text style={styles.body}>
          Document what you&apos;re building, share updates, and (optionally) invite contributors or run a PayPal fundraiser — entirely on your terms.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Type.h1, color: Colors.text },
  box: { flex: 1, alignItems: "center", justifyContent: "center", padding: Spacing.lg, gap: Spacing.sm },
  bubble: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: Spacing.md },
  eyebrow: { ...Type.label, color: Colors.primary },
  title2: { ...Type.h2, color: Colors.text, textAlign: "center" },
  body: { ...Type.body, color: Colors.textMuted, textAlign: "center", marginTop: Spacing.sm, paddingHorizontal: Spacing.md },
});
