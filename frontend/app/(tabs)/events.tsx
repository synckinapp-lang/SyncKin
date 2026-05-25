import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, FlatList, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { TopPills } from "@/src/components/TopPills";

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
  host: { username: string; display_name: string; avatar_url: string | null } | null;
};

type When = "upcoming" | "past";
type Fmt = "all" | "in_person" | "online";
type Cost = "all" | "free" | "paid";

export function formatEventDate(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const date = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return { date, time };
}

export default function Events() {
  const [events, setEvents] = useState<SyncEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [when, setWhen] = useState<When>("upcoming");
  const [fmt, setFmt] = useState<Fmt>("all");
  const [cost, setCost] = useState<Cost>("all");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ when });
    if (fmt !== "all") params.append("fmt", fmt);
    if (cost !== "all") params.append("cost", cost);
    const list = await api<SyncEvent[]>(`/events?${params.toString()}`);
    setEvents(list);
  }, [when, fmt, cost]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="events-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Events</Text>
        <Pressable testID="create-event-btn" onPress={() => router.push("/event/new")} hitSlop={8}>
          <Ionicons name="add-circle" size={28} color={Colors.primary} />
        </Pressable>
      </View>
      <TopPills active="events" />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        <FilterChip label="Upcoming" active={when === "upcoming"} onPress={() => setWhen("upcoming")} testID="filter-upcoming" />
        <FilterChip label="Past" active={when === "past"} onPress={() => setWhen("past")} testID="filter-past" />
        <View style={styles.divider} />
        <FilterChip label="All" active={fmt === "all"} onPress={() => setFmt("all")} testID="filter-fmt-all" />
        <FilterChip label="Online" active={fmt === "online"} onPress={() => setFmt("online")} testID="filter-online" icon="globe-outline" />
        <FilterChip label="In-person" active={fmt === "in_person"} onPress={() => setFmt("in_person")} testID="filter-inperson" icon="location-outline" />
        <View style={styles.divider} />
        <FilterChip label="Free" active={cost === "free"} onPress={() => setCost(cost === "free" ? "all" : "free")} testID="filter-free" />
        <FilterChip label="Paid" active={cost === "paid"} onPress={() => setCost(cost === "paid" ? "all" : "paid")} testID="filter-paid" />
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 48 }} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: Spacing.lg, paddingBottom: Spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          renderItem={({ item }) => <EventCard event={item} />}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={36} color={Colors.textSubtle} />
              <Text style={styles.emptyTxt}>No events match your filters.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function FilterChip({ label, active, onPress, icon, testID }: any) {
  return (
    <Pressable onPress={onPress} testID={testID} style={[chipStyles.chip, active && chipStyles.chipActive]}>
      {icon ? <Ionicons name={icon} size={14} color={active ? Colors.inverse : Colors.text} /> : null}
      <Text style={[chipStyles.chipTxt, active && chipStyles.chipTxtActive]}>{label}</Text>
    </Pressable>
  );
}

export function EventCard({ event, compact = false }: { event: SyncEvent; compact?: boolean }) {
  const { date, time } = formatEventDate(event.starts_at);
  return (
    <Pressable
      testID={`event-${event.id}`}
      onPress={() => router.push(`/event/${event.id}`)}
      style={[styles.card, compact && { marginBottom: 0 }]}
    >
      {event.cover_url ? (
        <Image source={{ uri: event.cover_url }} style={styles.cover} />
      ) : (
        <View style={[styles.cover, styles.coverPh]}>
          <Ionicons name="calendar-outline" size={32} color={Colors.primary} />
        </View>
      )}
      <View style={styles.cardBody}>
        <View style={styles.dateRow}>
          <Ionicons name="time-outline" size={14} color={Colors.primary} />
          <Text style={styles.dateText}>{date} · {time}</Text>
          <View style={{ flex: 1 }} />
          {event.cost_type === "paid" ? (
            <View style={[styles.pricePill, { backgroundColor: Colors.accentLight }]}>
              <Text style={[styles.pricePillTxt, { color: Colors.accent }]}>${event.cost_amount.toFixed(0)}</Text>
            </View>
          ) : (
            <View style={[styles.pricePill, { backgroundColor: Colors.primaryLight }]}>
              <Text style={[styles.pricePillTxt, { color: Colors.primary }]}>Free</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardTitle} numberOfLines={2}>{event.title}</Text>
        <View style={styles.metaRow}>
          <Ionicons
            name={event.format === "online" ? "globe-outline" : "location-outline"}
            size={14}
            color={Colors.textMuted}
          />
          <Text style={styles.metaTxt} numberOfLines={1}>
            {event.format === "online" ? "Online" : event.location_address}
          </Text>
          <Text style={styles.metaTxt}> · @{event.host?.username}</Text>
        </View>
        {event.rsvped ? (
          <View style={styles.rsvpedTag}>
            <Ionicons name="checkmark" size={12} color={Colors.primary} />
            <Text style={styles.rsvpedTxt}>You're going</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: Spacing.md, paddingVertical: 8,
    borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.bg, marginRight: Spacing.sm, minHeight: 36,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipTxt: { ...Type.captionMed, color: Colors.text },
  chipTxtActive: { color: Colors.inverse },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Type.h1, color: Colors.text },
  filterScroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm, alignItems: "center" },
  divider: { width: 1, height: 20, backgroundColor: Colors.border, marginHorizontal: Spacing.sm },
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bg, overflow: "hidden" },
  cover: { width: "100%", height: 140, backgroundColor: Colors.bgTint },
  coverPh: { alignItems: "center", justifyContent: "center" },
  cardBody: { padding: Spacing.md },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  dateText: { ...Type.captionMed, color: Colors.primary },
  pricePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  pricePillTxt: { ...Type.label, fontSize: 11 },
  cardTitle: { ...Type.h3, color: Colors.text, marginTop: 6 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6, flexWrap: "wrap" },
  metaTxt: { ...Type.caption, color: Colors.textMuted },
  rsvpedTag: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: Spacing.sm, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, backgroundColor: Colors.primaryLight, borderRadius: Radius.sm },
  rsvpedTxt: { ...Type.label, color: Colors.primary, fontSize: 11 },
  empty: { alignItems: "center", padding: Spacing.xl, gap: Spacing.sm },
  emptyTxt: { ...Type.body, color: Colors.textMuted, textAlign: "center" },
});
