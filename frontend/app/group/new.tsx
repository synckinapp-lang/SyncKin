import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function NewGroup() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;
    setErr(null);
    if (name.trim().length < 2) {
      setErr("Group name must be at least 2 characters.");
      toast("error", "Group name must be at least 2 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const ruleList = rules.split("\n").map((r) => r.trim()).filter(Boolean);
      const g = await api<any>("/groups", { method: "POST", body: { name: name.trim(), description: description.trim(), rules: ruleList } });
      toast("success", `Group "${g.name}" created`);
      router.replace(`/group/${g.id}`);
    } catch (e: any) {
      const msg = e.message || "Could not create group";
      setErr(msg);
      toast("error", msg);
    } finally { setSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe} testID="new-group-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>New group</Text>
          <View style={{ width: 26 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.lg }}>
          <Field label="Name" testID="new-group-name" value={name} onChangeText={setName} placeholder="e.g. Quiet Hours" />
          <Field label="Description" testID="new-group-desc" value={description} onChangeText={setDescription} placeholder="What is this group for?" multiline />
          <Field label="Rules (one per line)" testID="new-group-rules" value={rules} onChangeText={setRules} placeholder="Be kind&#10;No medical advice" multiline />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <Pressable testID="new-group-submit" onPress={submit} disabled={submitting} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnTxt}>Create group</Text>}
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
  err: { ...Type.caption, color: Colors.error, marginBottom: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", marginTop: Spacing.md, minHeight: 48, justifyContent: "center" },
  primaryBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
});
