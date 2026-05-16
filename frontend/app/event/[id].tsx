import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { formatEventDate } from "../(tabs)/events";

type SyncEvent = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  format: "in_person" | "online";
  location_address: string | null;
  location_url: string | null;
  cost_type: "free" | "paid";
  cost_amount: number;
  paypal_url: string | null;
  cover_url: string | null;
  rsvped: boolean;
  host_id: string;
  host: { id: string; username: string; display_name: string; avatar_url: string | null } | null;
};

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [event, setEvent] = useState<SyncEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const e = await api<SyncEvent>(`/events/${id}`);
    setEvent(e);
  }, [id]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleRsvp = async () => {
    if (!event) return;
    setSubmitting(true);
    try {
      const res = await api<{ rsvped: boolean }>(`/events/${event.id}/rsvp`, { method: "POST" });
      if (res.rsvped) {
        router.push(`/event/rsvp/${event.id}`);
      } else {
        await load();
      }
    } catch (e: any) {
      Alert.alert("Couldn't update RSVP", e.message || "Try again");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!event) return;
    Alert.alert("Cancel event?", `This removes "${event.title}" for everyone.`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel event", style: "destructive",
        onPress: async () => {
          await api(`/events/${event.id}`, { method: "DELETE" });
          router.back();
        },
      },
    ]);
  };

  const openLocation = async () => {
    if (!event) return;
    const url = event.format === "online" ? event.location_url : (event.location_address ? `https://maps.google.com/?q=${encodeURIComponent(event.location_address)}` : null);
    if (!url) return;
    try { await Linking.openURL(url); } catch { Alert.alert("Couldn't open link", url); }
  };

  if (loading || !event) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const isHost = user?.id === event.host_id;
  const { date, time } = formatEventDate(event.starts_at);
  const isPast = new Date(event.starts_at).getTime() < Date.now();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="event-detail">
      <View style={styles.headerBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.handle} numberOfLines={1}>Event</Text>
        {isHost ? (
          <Pressable onPress={handleDelete} hitSlop={12} testID="cancel-event-btn">
            <Ionicons name="trash-outline" size={22} color={Colors.accent} />
          </Pressable>
        ) : <View style={{ width: 22 }} />}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {event.cover_url ? (
          <Image source={{ uri: event.cover_url }} style={styles.cover} resizeMode="cover" />
        ) : (
          <View style={[styles.cover, styles.coverPh]}>
            <Ionicons name="calendar-outline" size={48} color={Colors.primary} />
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.row}>
            <View style={[styles.pill, event.cost_type === "paid" ? { backgroundColor: Colors.accentLight } : { backgroundColor: Colors.primaryLight }]}>
              <Text style={[styles.pillTxt, { color: event.cost_type === "paid" ? Colors.accent : Colors.primary }]}>
                {event.cost_type === "paid" ? `$${event.cost_amount.toFixed(2)}` : "Free"}
              </Text>
            </View>
            <View style={styles.pillPlain}>
              <Ionicons name={event.format === "online" ? "globe-outline" : "location-outline"} size={12} color={Colors.text} />
              <Text style={styles.pillPlainTxt}>{event.format === "online" ? "Online" : "In-person"}</Text>
            </View>
            {isPast ? <Text style={styles.pastTag}>· Past event</Text> : null}
          </View>

          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.metaBlock}>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={18} color={Colors.primary} />
              <View>
                <Text style={styles.metaPrimary}>{date}</Text>
                <Text style={styles.metaSecondary}>{time}</Text>
              </View>
            </View>
            <Pressable onPress={openLocation} style={styles.metaRow} testID="event-location">
              <Ionicons name={event.format === "online" ? "globe-outline" : "location-outline"} size={18} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.metaPrimary}>{event.format === "online" ? "Online event" : event.location_address}</Text>
                {event.format === "online" && event.location_url ? (
                  <Text style={styles.metaLink} numberOfLines={1}>{event.location_url}</Text>
                ) : null}
              </View>
            </Pressable>
            <Pressable
              onPress={() => event.host && router.push(`/profile/${event.host.username}`)}
              style={styles.metaRow}
              testID="event-host"
            >
              <Ionicons name="person-outline" size={18} color={Colors.primary} />
              <View>
                <Text style={styles.metaPrimary}>Hosted by {event.host?.display_name}</Text>
                <Text style={styles.metaSecondary}>@{event.host?.username}</Text>
              </View>
            </Pressable>
          </View>

          {event.description ? (
            <>
              <Text style={styles.sectionLabel}>ABOUT</Text>
              <Text style={styles.description}>{event.description}</Text>
            </>
          ) : null}

          {event.cost_type === "paid" ? (
            <View style={styles.paypalCard}>
              <Ionicons name="logo-paypal" size={18} color={Colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.paypalTitle}>Pay the host via PayPal</Text>
                <Text style={styles.paypalSub}>After RSVPing you'll get the PayPal link to pay ${event.cost_amount.toFixed(2)} directly to the host.</Text>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        {isHost ? (
          <View style={styles.hostNote}>
            <Ionicons name="sparkles" size={16} color={Colors.primary} />
            <Text style={styles.hostNoteTxt}>You're hosting this event</Text>
          </View>
        ) : isPast ? (
          <View style={[styles.rsvpBtn, { backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border }]}>
            <Text style={[styles.rsvpBtnTxt, { color: Colors.textMuted }]}>This event has passed</Text>
          </View>
        ) : (
          <Pressable
            testID="rsvp-btn"
            onPress={handleRsvp}
            disabled={submitting}
            style={[styles.rsvpBtn, event.rsvped && styles.rsvpBtnActive, submitting && { opacity: 0.6 }]}
          >
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : (
              <>
                <Ionicons
                  name={event.rsvped ? "checkmark-circle" : "calendar"}
                  size={18}
                  color={event.rsvped ? Colors.primary : Colors.inverse}
                />
                <Text style={[styles.rsvpBtnTxt, event.rsvped && { color: Colors.primary }]}>
                  {event.rsvped ? "You're going · tap to cancel" : (event.cost_type === "paid" ? `RSVP & pay $${event.cost_amount.toFixed(2)}` : "RSVP — count me in")}
                </Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  handle: { ...Type.bodySemi, color: Colors.text, flex: 1, textAlign: "center" },
  cover: { width: "100%", height: 220, backgroundColor: Colors.bgTint },
  coverPh: { alignItems: "center", justifyContent: "center" },
  body: { padding: Spacing.lg },
  row: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, flexWrap: "wrap" },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  pillTxt: { ...Type.label, fontSize: 11 },
  pillPlain: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border },
  pillPlainTxt: { ...Type.label, fontSize: 11, color: Colors.text },
  pastTag: { ...Type.caption, color: Colors.textMuted },
  title: { ...Type.h1, color: Colors.text, marginTop: Spacing.sm },
  metaBlock: { marginTop: Spacing.lg, padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, gap: Spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  metaPrimary: { ...Type.bodyMedium, color: Colors.text },
  metaSecondary: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  metaLink: { ...Type.caption, color: Colors.primary, marginTop: 2 },
  sectionLabel: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.xl, marginBottom: 6 },
  description: { ...Type.body, color: Colors.text, lineHeight: 24 },
  paypalCard: { flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.xl, padding: Spacing.md, backgroundColor: Colors.accentLight, borderRadius: Radius.md },
  paypalTitle: { ...Type.bodySemi, color: Colors.accent },
  paypalSub: { ...Type.caption, color: Colors.accent, marginTop: 2 },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: Spacing.lg, paddingBottom: Spacing.xl, backgroundColor: Colors.bg, borderTopWidth: 1, borderTopColor: Colors.divider },
  rsvpBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: Spacing.sm, paddingVertical: 16, borderRadius: Radius.pill, backgroundColor: Colors.primary, minHeight: 52 },
  rsvpBtnActive: { backgroundColor: Colors.primaryLight, borderWidth: 1, borderColor: Colors.primary },
  rsvpBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
  hostNote: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 16, borderRadius: Radius.pill, backgroundColor: Colors.primaryLight },
  hostNoteTxt: { ...Type.bodySemi, color: Colors.primary },
});
