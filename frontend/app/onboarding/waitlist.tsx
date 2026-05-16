import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Waitlist() {
  const { scores } = useLocalSearchParams<{ scores?: string }>();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const join = async () => {
    if (!email.includes("@")) {
      setErr("Please enter a valid email");
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      let parsedScores: any = {};
      try { parsedScores = scores ? JSON.parse(scores) : {}; } catch {}
      await api("/auth/waitlist", { method: "POST", body: { email, quiz_scores: parsedScores }, auth: false });
      setDone(true);
    } catch (e: any) {
      setErr(e.message || "Could not save your email");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="waitlist-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.center}>
          <View style={styles.bubble}>
            <Ionicons name="heart-outline" size={42} color={Colors.primary} />
          </View>
          <Text style={styles.eyebrow}>WAITLIST</Text>
          <Text style={styles.title}>We&apos;ve hit our beta limit for now.</Text>
          <Text style={styles.body}>
            We&apos;re growing slowly and intentionally — keeping the community small while we shape it. Drop your
            email and we&apos;ll reach out when we open more space.
          </Text>

          {!done ? (
            <View style={{ width: "100%", marginTop: Spacing.lg }}>
              <TextInput
                testID="waitlist-email"
                placeholder="you@example.com"
                placeholderTextColor={Colors.textSubtle}
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {err ? <Text style={styles.err}>{err}</Text> : null}
              <Pressable
                onPress={join}
                disabled={submitting}
                testID="waitlist-submit"
                style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
              >
                {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnText}>Join the waitlist</Text>}
              </Pressable>
            </View>
          ) : (
            <View style={styles.doneBox}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
              <Text style={styles.doneText}>You&apos;re on the list. We&apos;ll be in touch.</Text>
            </View>
          )}

          <Pressable onPress={() => router.replace("/onboarding/landing")} style={{ marginTop: Spacing.xl }}>
            <Text style={styles.secondary}>Back to start</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, padding: Spacing.lg, alignItems: "center", justifyContent: "center" },
  bubble: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: Spacing.lg },
  eyebrow: { ...Type.label, color: Colors.primary, marginBottom: Spacing.sm },
  title: { ...Type.h2, color: Colors.text, textAlign: "center", marginBottom: Spacing.md },
  body: { ...Type.body, color: Colors.textMuted, textAlign: "center" },
  input: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md },
  err: { ...Type.caption, color: Colors.error, marginBottom: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", minHeight: 48, justifyContent: "center" },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
  doneBox: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginTop: Spacing.lg, padding: Spacing.md, backgroundColor: Colors.primaryLight, borderRadius: Radius.md },
  doneText: { ...Type.bodyMedium, color: Colors.text, flex: 1 },
  secondary: { ...Type.caption, color: Colors.textMuted },
});
