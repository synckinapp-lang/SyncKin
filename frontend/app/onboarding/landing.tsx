import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function Landing() {
  return (
    <SafeAreaView style={styles.safe} testID="landing-screen">
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brand}>
          <View style={styles.logoMark}>
            <Ionicons name="infinite" size={28} color={Colors.primary} />
          </View>
          <Text style={styles.brandName}>SyncKin</Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>A PRIVATE COMMUNITY</Text>
          <Text style={styles.heroTitle}>Find people whose brains work like yours.</Text>
          <Text style={styles.heroBody}>
            SyncKin is a verified space for neurodivergent folks — autistic, ADHD, AuDHD, sensory-different,
            late-diagnosed, and everything in between. No follower counts. No like counts. Just real people,
            real connection.
          </Text>
        </View>

        <View style={styles.featureList}>
          {[
            { icon: "people-outline", title: "Verified community", body: "A short reflection quiz keeps the space ours." },
            { icon: "eye-off-outline", title: "No social metrics", body: "Likes, follows, comments — all silent." },
            { icon: "compass-outline", title: "Built for our brains", body: "Calm pacing, clear structure, low pressure." },
          ].map((f) => (
            <View key={f.title} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name={f.icon as any} size={20} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureBody}>{f.body}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          testID="apply-btn"
          onPress={() => router.push("/onboarding/quiz")}
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.primaryBtnText}>Take the quiz to apply</Text>
        </Pressable>
        <Pressable testID="login-link" onPress={() => router.push("/onboarding/login")} style={styles.secondaryLink}>
          <Text style={styles.secondaryLinkText}>I already have an account</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  brand: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginTop: Spacing.sm, marginBottom: Spacing.xl },
  logoMark: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center",
  },
  brandName: { ...Type.h3, color: Colors.text },
  hero: { marginBottom: Spacing.xl },
  eyebrow: { ...Type.label, color: Colors.primary, marginBottom: Spacing.sm },
  heroTitle: { ...Type.h1, color: Colors.text, marginBottom: Spacing.md },
  heroBody: { ...Type.bodyLarge, color: Colors.textMuted },
  featureList: { gap: Spacing.md },
  featureRow: {
    flexDirection: "row", gap: Spacing.md, alignItems: "flex-start",
    padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.border,
  },
  featureIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center",
  },
  featureTitle: { ...Type.bodySemi, color: Colors.text, marginBottom: 2 },
  featureBody: { ...Type.caption, color: Colors.textMuted },
  footer: { padding: Spacing.lg, gap: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.divider, backgroundColor: Colors.bg },
  primaryBtn: {
    backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill,
    alignItems: "center", justifyContent: "center", minHeight: 48,
  },
  primaryBtnText: { ...Type.bodySemi, color: Colors.inverse },
  secondaryLink: { alignItems: "center", paddingVertical: Spacing.sm },
  secondaryLinkText: { ...Type.caption, color: Colors.textMuted },
});
