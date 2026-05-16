import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Events() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="events-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Events</Text>
      </View>
      <ComingSoon
        icon="calendar-outline"
        title="Events are coming next"
        body="Host-listed gatherings — in-person and online. Filter by date, price, and format. RSVP without ever leaving SyncKin."
      />
    </SafeAreaView>
  );
}

export function ComingSoon({ icon, title, body }: { icon: any; title: string; body: string }) {
  return (
    <View style={styles.box} testID="coming-soon">
      <View style={styles.bubble}>
        <Ionicons name={icon} size={32} color={Colors.primary} />
      </View>
      <Text style={styles.eyebrow}>COMING SOON</Text>
      <Text style={styles.title2}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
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
