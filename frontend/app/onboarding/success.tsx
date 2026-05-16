import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Success() {
  const { scores } = useLocalSearchParams<{ scores?: string }>();
  return (
    <SafeAreaView style={styles.safe} testID="quiz-success-screen">
      <View style={styles.center}>
        <View style={styles.checkBubble}>
          <Ionicons name="checkmark" size={48} color={Colors.primary} />
        </View>
        <Text style={styles.eyebrow}>WELCOME</Text>
        <Text style={styles.title}>You&apos;re one of us.</Text>
        <Text style={styles.body}>
          Your reflections resonate with the SyncKin community. Let&apos;s set up your account so you can start
          finding your people.
        </Text>
      </View>
      <View style={styles.footer}>
        <Pressable
          testID="continue-signup-btn"
          onPress={() =>
            router.replace({ pathname: "/onboarding/signup", params: { scores: scores || "{}" } })
          }
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Create my account</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: Spacing.lg },
  checkBubble: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: Colors.primaryLight,
    alignItems: "center", justifyContent: "center", marginBottom: Spacing.lg,
  },
  eyebrow: { ...Type.label, color: Colors.primary, marginBottom: Spacing.sm },
  title: { ...Type.h1, color: Colors.text, textAlign: "center", marginBottom: Spacing.md },
  body: { ...Type.bodyLarge, color: Colors.textMuted, textAlign: "center", paddingHorizontal: Spacing.md },
  footer: { padding: Spacing.lg },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", minHeight: 48, justifyContent: "center" },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
});
