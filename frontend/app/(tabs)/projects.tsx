import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ComingSoon } from "./events";
import { Colors, Spacing, Type } from "@/src/theme";

export default function Projects() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="projects-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Projects</Text>
      </View>
      <ComingSoon
        icon="rocket-outline"
        title="Projects launching soon"
        body="Document what you're building, share updates, and (optionally) invite contributors or run a PayPal fundraiser — entirely on your terms."
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Type.h1, color: Colors.text },
});
