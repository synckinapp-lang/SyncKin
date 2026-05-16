import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { formatEventDate } from "../../(tabs)/events";

type SyncEvent = {
  id: string;
  title: string;
  starts_at: string;
  format: "in_person" | "online";
  location_address: string | null;
  location_url: string | null;
  cost_type: "free" | "paid";
  cost_amount: number;
  paypal_url: string | null;
  host: { username: string; display_name: string } | null;
};

export default function RsvpConfirmation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<SyncEvent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!id) return;
      const e = await api<SyncEvent>(`/events/${id}`);
      setEvent(e);
      setLoading(false);
    })();
  }, [id]);

  const payNow = async () => {
    if (!event?.paypal_url) {
      Alert.alert("PayPal not set", "The host hasn't added a PayPal link yet.");
      return;
    }
    let url = event.paypal_url.trim().replace(/\/+$/, "");
    if (/paypal\.me\//i.test(url) && !/paypal\.me\/[^/]+\/\d/i.test(url)) {
      url = `${url}/${event.cost_amount.toFixed(2)}`;
    }
    try {
      const ok = await Linking.canOpenURL(url);
      if (!ok) throw new Error("cannot open");
      await Linking.openURL(url);
    } catch {
      Alert.alert("Couldn't open PayPal", `Open this link manually:\n${url}`);
    }
  };

  if (loading || !event) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const { date, time } = formatEventDate(event.starts_at);

  return (
    <SafeAreaView style={styles.safe} testID="rsvp-confirmation">
      <View style={styles.headerBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="close" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.handle}>RSVP confirmed</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 120 }}>
        <View style={styles.checkBubble}>
          <Ionicons name="checkmark" size={42} color={Colors.primary} />
        </View>
        <Text style={styles.eyebrow}>YOU&apos;RE GOING</Text>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.sub}>Hosted by @{event.host?.username}</Text>

        <View style={styles.card}>
          <DetailRow icon="time-outline" label="When" primary={date} secondary={time} />
          <View style={styles.cardDivider} />
          <DetailRow
            icon={event.format === "online" ? "globe-outline" : "location-outline"}
            label="Where"
            primary={event.format === "online" ? "Online event" : (event.location_address || "TBA")}
            secondary={event.format === "online" ? event.location_url || "Link will be shared" : "Tap below for directions"}
          />
          <View style={styles.cardDivider} />
          <DetailRow
            icon={event.cost_type === "paid" ? "cash-outline" : "gift-outline"}
            label="Cost"
            primary={event.cost_type === "paid" ? `$${event.cost_amount.toFixed(2)}` : "Free"}
            secondary={event.cost_type === "paid" ? "Pay the host directly via PayPal" : "No payment required"}
          />
        </View>

        {event.cost_type === "paid" ? (
          <Pressable testID="pay-now-btn" onPress={payNow} style={styles.payBtn}>
            <Ionicons name="logo-paypal" size={18} color={Colors.inverse} />
            <Text style={styles.payBtnTxt}>Pay ${event.cost_amount.toFixed(2)} with PayPal</Text>
          </Pressable>
        ) : null}

        <Pressable testID="back-to-events" onPress={() => router.replace("/(tabs)/events")} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnTxt}>Back to events</Text>
        </Pressable>

        <Text style={styles.footnote}>
          You can cancel your RSVP anytime from the event page.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ icon, label, primary, secondary }: any) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}><Ionicons name={icon} size={18} color={Colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailPrimary}>{primary}</Text>
        {secondary ? <Text style={styles.detailSecondary} numberOfLines={2}>{secondary}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  handle: { ...Type.bodySemi, color: Colors.text },
  checkBubble: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center", alignSelf: "center", marginTop: Spacing.lg },
  eyebrow: { ...Type.label, color: Colors.primary, textAlign: "center", marginTop: Spacing.md },
  title: { ...Type.h1, color: Colors.text, textAlign: "center", marginTop: Spacing.sm },
  sub: { ...Type.body, color: Colors.textMuted, textAlign: "center", marginTop: 4 },
  card: { marginTop: Spacing.xl, padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  cardDivider: { height: 1, backgroundColor: Colors.divider, marginVertical: Spacing.md },
  detailRow: { flexDirection: "row", gap: Spacing.md, alignItems: "flex-start" },
  detailIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  detailLabel: { ...Type.label, color: Colors.textMuted },
  detailPrimary: { ...Type.bodySemi, color: Colors.text, marginTop: 2 },
  detailSecondary: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  payBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: Spacing.sm, marginTop: Spacing.lg, paddingVertical: 16, borderRadius: Radius.pill, backgroundColor: Colors.accent, minHeight: 52 },
  payBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
  secondaryBtn: { marginTop: Spacing.md, paddingVertical: 14, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bg, alignItems: "center", minHeight: 48, justifyContent: "center" },
  secondaryBtnTxt: { ...Type.bodySemi, color: Colors.text },
  footnote: { ...Type.caption, color: Colors.textMuted, textAlign: "center", marginTop: Spacing.lg },
});
