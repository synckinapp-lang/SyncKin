import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="login-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color={Colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.sub}>Sign in to SyncKin</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            testID="login-email"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={Colors.textSubtle}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.label}>Password</Text>
          <TextInput
            testID="login-password"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor={Colors.textSubtle}
            secureTextEntry
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <Pressable testID="login-submit" onPress={submit} disabled={submitting} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnText}>Sign in</Text>}
          </Pressable>

          <View style={styles.hint}>
            <Text style={styles.hintText}>Demo accounts (password: password123):</Text>
            <Text style={styles.hintEmail}>maya@synckin.app</Text>
            <Text style={styles.hintEmail}>jordan@synckin.app</Text>
            <Text style={styles.hintEmail}>aria@synckin.app</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  title: { ...Type.h1, color: Colors.text, marginBottom: Spacing.xs },
  sub: { ...Type.body, color: Colors.textMuted, marginBottom: Spacing.lg },
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6, marginTop: Spacing.sm },
  input: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  err: { ...Type.caption, color: Colors.error, marginBottom: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", marginTop: Spacing.md, minHeight: 48, justifyContent: "center" },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
  hint: { marginTop: Spacing.xl, padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  hintText: { ...Type.label, color: Colors.textMuted, marginBottom: 6 },
  hintEmail: { ...Type.caption, color: Colors.text },
});
