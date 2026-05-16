import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Signup() {
  const { scores } = useLocalSearchParams<{ scores?: string }>();
  const { signup } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bio, setBio] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    if (!displayName.trim() || !username.trim() || !email.trim() || password.length < 6) {
      setErr("Please fill all fields. Password must be 6+ characters.");
      return;
    }
    setSubmitting(true);
    try {
      let parsedScores: any = {};
      try { parsedScores = scores ? JSON.parse(scores) : { qualified: true }; } catch { parsedScores = { qualified: true }; }
      await signup({
        display_name: displayName.trim(),
        username: username.replace(/^@/, "").trim(),
        email: email.trim(),
        password,
        bio: bio.trim(),
        quiz_scores: parsedScores,
      });
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Could not create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="signup-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color={Colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.sub}>This is the only sign-up step — you&apos;re already in.</Text>

          <Field label="Display name" testID="signup-display-name" value={displayName} onChangeText={setDisplayName} placeholder="Maya Chen" autoCapitalize="words" />
          <Field label="Username" testID="signup-username" value={username} onChangeText={setUsername} placeholder="@maya" autoCapitalize="none" autoCorrect={false} />
          <Field label="Email" testID="signup-email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <Field label="Password" testID="signup-password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secureTextEntry />
          <Field label="Bio (optional)" testID="signup-bio" value={bio} onChangeText={setBio} placeholder="Tell us a little about you" multiline />

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <Pressable testID="signup-submit" onPress={submit} disabled={submitting} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnText}>Create account</Text>}
          </Pressable>

          <Pressable onPress={() => router.replace("/onboarding/login")} style={{ marginTop: Spacing.md, alignItems: "center" }}>
            <Text style={styles.altLink}>I already have an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: any) {
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={fStyles.label}>{props.label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={Colors.textSubtle}
        style={[fStyles.input, props.multiline && { minHeight: 80, textAlignVertical: "top" }]}
      />
    </View>
  );
}

const fStyles = StyleSheet.create({
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6 },
  input: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  title: { ...Type.h1, color: Colors.text, marginBottom: Spacing.xs },
  sub: { ...Type.body, color: Colors.textMuted, marginBottom: Spacing.lg },
  err: { ...Type.caption, color: Colors.error, marginBottom: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", marginTop: Spacing.sm, minHeight: 48, justifyContent: "center" },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
  altLink: { ...Type.caption, color: Colors.textMuted },
});
