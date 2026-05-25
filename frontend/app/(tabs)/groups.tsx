import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { TopPills } from "@/src/components/TopPills";

type Group = {
  id: string;
  name: string;
  description: string;
  rules: string[];
  joined?: boolean;
};

export default function Groups() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");

  const load = useCallback(async (search = "") => {
    const data = await api<Group[]>(`/groups${search ? `?q=${encodeURIComponent(search)}` : ""}`);
    setGroups(data);
  }, []);

  useEffect(() => {
    (async () => {
      await load();
      setLoading(false);
    })();
  }, [load]);

  useFocusEffect(useCallback(() => { load(q); }, [load, q]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load(q);
    setRefreshing(false);
  };

  const toggleJoin = async (id: string) => {
    setGroups((cur) => cur.map((g) => (g.id === id ? { ...g, joined: !g.joined } : g)));
    try {
      await api(`/groups/${id}/join`, { method: "POST" });
    } catch {
      setGroups((cur) => cur.map((g) => (g.id === id ? { ...g, joined: !g.joined } : g)));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="groups-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Groups</Text>
        <Pressable testID="create-group-btn" onPress={() => router.push("/group/new")} hitSlop={8}>
          <Ionicons name="add-circle" size={28} color={Colors.primary} />
        </Pressable>
      </View>
      <TopPills active="groups" />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textSubtle} />
        <TextInput
          testID="group-search"
          value={q}
          onChangeText={(v) => { setQ(v); load(v); }}
          placeholder="Search groups"
          placeholderTextColor={Colors.textSubtle}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 48 }} />
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ padding: Spacing.lg, paddingBottom: Spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`group-${item.id}`}
              onPress={() => router.push(`/group/${item.id}`)}
              style={styles.card}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
              </View>
              <Pressable
                testID={`join-${item.id}`}
                onPress={() => toggleJoin(item.id)}
                style={[styles.joinBtn, item.joined && styles.joinedBtn]}
              >
                <Text style={[styles.joinTxt, item.joined && styles.joinedTxt]}>{item.joined ? "Joined" : "Join"}</Text>
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No groups yet. Create the first one!</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Type.h1, color: Colors.text },
  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: Spacing.sm,
    marginHorizontal: Spacing.lg, paddingHorizontal: Spacing.md, paddingVertical: 10,
    backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { ...Type.body, color: Colors.text, flex: 1 },
  card: { flexDirection: "row", alignItems: "center", gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bg, marginBottom: Spacing.sm },
  name: { ...Type.bodySemi, color: Colors.text },
  desc: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  joinBtn: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: Colors.primary, minHeight: 36, justifyContent: "center" },
  joinedBtn: { backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border },
  joinTxt: { ...Type.captionMed, color: Colors.inverse },
  joinedTxt: { color: Colors.textMuted },
  empty: { ...Type.body, color: Colors.textMuted, textAlign: "center", padding: Spacing.xl },
});
