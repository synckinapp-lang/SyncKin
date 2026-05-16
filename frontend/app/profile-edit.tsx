import React, { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function EditProfile() {
  const { user, refresh } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [paypalUrl, setPaypalUrl] = useState("");
  const [fundEnabled, setFundEnabled] = useState(false);
  const [fundGoal, setFundGoal] = useState("");
  const [fundRaised, setFundRaised] = useState("");
  const [fundPaypal, setFundPaypal] = useState("");
  const [progEnabled, setProgEnabled] = useState(false);
  const [progPct, setProgPct] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.display_name);
    setBio(user.bio || "");
    setAvatarUrl(user.avatar_url || "");
    setFundEnabled(!!user.fundraiser_enabled);
    setFundGoal(String(user.fundraiser_goal || ""));
    setFundRaised(String(user.fundraiser_raised || ""));
    setFundPaypal(user.fundraiser_paypal_url || "");
    setProgEnabled(!!user.progress_enabled);
    setProgPct(String(user.progress_percent || ""));
  }, [user]);

  const save = async () => {
    setErr(null);
    setSubmitting(true);
    try {
      await api("/auth/me", {
        method: "PUT",
        body: {
          display_name: displayName.trim(),
          bio: bio.trim(),
          avatar_url: avatarUrl.trim() || null,
          paypal_url: paypalUrl.trim() || null,
          fundraiser_enabled: fundEnabled,
          fundraiser_goal: parseFloat(fundGoal) || 0,
          fundraiser_raised: parseFloat(fundRaised) || 0,
          fundraiser_paypal_url: fundPaypal.trim() || null,
          progress_enabled: progEnabled,
          progress_percent: Math.max(0, Math.min(100, parseFloat(progPct) || 0)),
        },
      });
      await refresh();
      router.back();
    } catch (e: any) {
      setErr(e.message || "Could not save");
    } finally { setSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe} testID="edit-profile-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>Edit profile</Text>
          <View style={{ width: 26 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 120 }}>
          <Field label="Display name" value={displayName} onChangeText={setDisplayName} />
          <Field label="Bio" value={bio} onChangeText={setBio} multiline />
          <Field label="Avatar URL" value={avatarUrl} onChangeText={setAvatarUrl} placeholder="https://..." autoCapitalize="none" />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Show fundraiser bar</Text>
              <Text style={styles.toggleHint}>Maroon bar on your profile linked to your PayPal</Text>
            </View>
            <Switch value={fundEnabled} onValueChange={setFundEnabled} thumbColor={Colors.bg} trackColor={{ true: Colors.accent, false: Colors.border }} testID="toggle-fundraiser" />
          </View>
          {fundEnabled ? (
            <>
              <Field label="Goal (USD)" value={fundGoal} onChangeText={setFundGoal} keyboardType="numeric" />
              <Field label="Raised (USD)" value={fundRaised} onChangeText={setFundRaised} keyboardType="numeric" />
              <Field label="PayPal URL" value={fundPaypal} onChangeText={setFundPaypal} placeholder="https://paypal.me/you" autoCapitalize="none" />
            </>
          ) : null}

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Show project progress bar</Text>
              <Text style={styles.toggleHint}>Chartreuse bar showing overall project completion</Text>
            </View>
            <Switch value={progEnabled} onValueChange={setProgEnabled} thumbColor={Colors.bg} trackColor={{ true: Colors.primary, false: Colors.border }} testID="toggle-progress" />
          </View>
          {progEnabled ? (
            <Field label="Progress (%)" value={progPct} onChangeText={setProgPct} keyboardType="numeric" />
          ) : null}

          {err ? <Text style={styles.err}>{err}</Text> : null}
          <Pressable testID="save-profile-btn" onPress={save} disabled={submitting} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnTxt}>Save</Text>}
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  title: { ...Type.h3, color: Colors.text },
  toggleRow: { flexDirection: "row", alignItems: "center", paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  toggleLabel: { ...Type.bodyMedium, color: Colors.text },
  toggleHint: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  fieldHint: { ...Type.caption, color: Colors.textMuted, marginTop: -Spacing.sm, marginBottom: Spacing.md },
  err: { ...Type.caption, color: Colors.error, marginVertical: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", marginTop: Spacing.lg, minHeight: 48, justifyContent: "center" },
  primaryBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
});
