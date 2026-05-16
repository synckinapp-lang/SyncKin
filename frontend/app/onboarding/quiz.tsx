import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Q = { id: string; category: string; text: string };
type Opt = { label: string; value: number };

export default function Quiz() {
  const [questions, setQuestions] = useState<Q[]>([]);
  const [options, setOptions] = useState<Opt[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const data = await api<{ questions: Q[]; options: Opt[] }>("/quiz/questions", { auth: false });
      setQuestions(data.questions);
      setOptions(data.options);
      setLoading(false);
    })();
  }, []);

  const q = questions[idx];
  const total = questions.length;
  const progress = total > 0 ? (idx + 1) / total : 0;
  const selected = q ? answers[q.id] : undefined;

  const next = async () => {
    if (selected === undefined) return;
    if (idx + 1 < total) {
      setIdx(idx + 1);
      return;
    }
    // submit
    setSubmitting(true);
    try {
      const result = await api<{ qualified: boolean; categories: Record<string, number>; threshold: number }>(
        "/quiz/score",
        { method: "POST", body: { answers }, auth: false }
      );
      if (result.qualified) {
        router.replace({
          pathname: "/onboarding/success",
          params: { scores: JSON.stringify(result) },
        });
      } else {
        router.replace({
          pathname: "/onboarding/waitlist",
          params: { scores: JSON.stringify(result) },
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const prev = () => {
    if (idx > 0) setIdx(idx - 1);
    else router.back();
  };

  if (loading || !q) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} testID="quiz-screen">
      <View style={styles.header}>
        <Pressable onPress={prev} hitSlop={12} testID="quiz-back">
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerCount}>{idx + 1} / {total}</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.category} testID="quiz-category">{q.category}</Text>
        <Text style={styles.question} testID="quiz-question">{q.text}</Text>

        <View style={styles.options}>
          {options.map((o) => {
            const active = selected === o.value;
            return (
              <Pressable
                key={o.value}
                testID={`quiz-opt-${o.value}`}
                onPress={() => setAnswers({ ...answers, [q.id]: o.value })}
                style={[styles.option, active && styles.optionActive]}
              >
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={[styles.optionText, active && styles.optionTextActive]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={next}
          disabled={selected === undefined || submitting}
          testID="quiz-next"
          style={[styles.primaryBtn, (selected === undefined || submitting) && styles.primaryBtnDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color={Colors.inverse} />
          ) : (
            <Text style={styles.primaryBtnText}>{idx + 1 === total ? "See result" : "Next"}</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  headerCount: { ...Type.captionMed, color: Colors.textMuted },
  progressTrack: { height: 6, backgroundColor: Colors.primaryLight, marginHorizontal: Spacing.lg, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, backgroundColor: Colors.primary },
  body: { padding: Spacing.lg, paddingTop: Spacing.xl },
  category: { ...Type.label, color: Colors.primary, marginBottom: Spacing.md },
  question: { ...Type.h2, color: Colors.text, marginBottom: Spacing.xl },
  options: { gap: Spacing.sm },
  option: {
    flexDirection: "row", alignItems: "center", gap: Spacing.md,
    paddingVertical: Spacing.md, paddingHorizontal: Spacing.md,
    borderRadius: Radius.md, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border,
    minHeight: 56,
  },
  optionActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  radio: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  radioActive: { borderColor: Colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  optionText: { ...Type.body, color: Colors.text },
  optionTextActive: { ...Type.bodySemi, color: Colors.text },
  footer: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.divider },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", minHeight: 48, justifyContent: "center" },
  primaryBtnDisabled: { backgroundColor: Colors.textSubtle, opacity: 0.7 },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
});
