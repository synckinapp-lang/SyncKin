import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { TopPills } from "@/src/components/TopPills";

type Store = {
  id: string;
  name: string;
  bio: string;
  banner_url: string | null;
  paypal_url: string | null;
  product_count: number;
  owner: { username: string; display_name: string; avatar_url: string | null } | null;
};

export default function Marketplace() {
  const [stores, setStores] = useState<Store[]>([]);
  const [mine, setMine] = useState<Store | null>(null);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (search = "") => {
    const list = await api<Store[]>(`/stores${search ? `?q=${encodeURIComponent(search)}` : ""}`);
    setStores(list);
    try {
      const m = await api<Store | null>("/stores/mine");
      setMine(m);
    } catch {
      setMine(null);
    }
  }, []);

  useEffect(() => {
    (async () => { await load(); setLoading(false); })();
  }, [load]);

  useFocusEffect(useCallback(() => { load(q); }, [load, q]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load(q);
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="marketplace-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Shop</Text>
        <Pressable
          testID="store-create-or-edit"
          onPress={() => router.push(mine ? `/store/${mine.id}` : "/store/edit")}
          hitSlop={8}
        >
          <Ionicons
            name={mine ? "storefront" : "add-circle"}
            size={28}
            color={Colors.primary}
          />
        </Pressable>
      </View>
      <TopPills active="shop" />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textSubtle} />
        <TextInput
          testID="store-search"
          value={q}
          onChangeText={(v) => { setQ(v); load(v); }}
          placeholder="Search stores"
          placeholderTextColor={Colors.textSubtle}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {mine ? (
        <Pressable testID="my-store-banner" onPress={() => router.push(`/store/${mine.id}`)} style={styles.myStore}>
          <View style={styles.myStoreLeft}>
            <Text style={styles.myStoreLabel}>YOUR STORE</Text>
            <Text style={styles.myStoreName} numberOfLines={1}>{mine.name}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </Pressable>
      ) : (
        <Pressable testID="open-store-btn" onPress={() => router.push("/store/edit")} style={styles.openStore}>
          <Ionicons name="storefront-outline" size={20} color={Colors.primary} />
          <Text style={styles.openStoreText}>Open your own storefront</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </Pressable>
      )}

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 48 }} />
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: Spacing.lg, paddingBottom: Spacing.xl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`store-${item.id}`}
              onPress={() => router.push(`/store/${item.id}`)}
              style={styles.card}
            >
              {item.banner_url ? (
                <Image source={{ uri: item.banner_url }} style={styles.banner} />
              ) : (
                <View style={[styles.banner, styles.bannerPlaceholder]}>
                  <Ionicons name="storefront-outline" size={36} color={Colors.primary} />
                </View>
              )}
              <View style={styles.cardBody}>
                <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.cardOwner}>by @{item.owner?.username}</Text>
                {item.bio ? <Text style={styles.cardBio} numberOfLines={2}>{item.bio}</Text> : null}
                <View style={styles.cardMeta}>
                  <Ionicons name="cube-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.cardMetaTxt}>
                    {item.product_count} {item.product_count === 1 ? "listing" : "listings"}
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="storefront-outline" size={36} color={Colors.textSubtle} />
              <Text style={styles.emptyTxt}>No stores yet — open the first one.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },
  title: { ...Type.h1, color: Colors.text },
  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: Spacing.sm,
    marginHorizontal: Spacing.lg, paddingHorizontal: Spacing.md, paddingVertical: 10,
    backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { ...Type.body, color: Colors.text, flex: 1 },
  myStore: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginHorizontal: Spacing.lg, marginTop: Spacing.md, padding: Spacing.md,
    backgroundColor: Colors.primaryLight, borderRadius: Radius.md,
  },
  myStoreLeft: { flex: 1 },
  myStoreLabel: { ...Type.label, color: Colors.primary },
  myStoreName: { ...Type.bodySemi, color: Colors.text, marginTop: 2 },
  openStore: {
    flexDirection: "row", alignItems: "center", gap: Spacing.sm,
    marginHorizontal: Spacing.lg, marginTop: Spacing.md, padding: Spacing.md,
    backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
  },
  openStoreText: { ...Type.bodyMedium, color: Colors.text, flex: 1 },
  card: {
    backgroundColor: Colors.bg, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border,
    marginBottom: Spacing.md, overflow: "hidden",
  },
  banner: { width: "100%", height: 130, backgroundColor: Colors.bgTint },
  bannerPlaceholder: { alignItems: "center", justifyContent: "center" },
  cardBody: { padding: Spacing.md },
  cardName: { ...Type.h3, color: Colors.text },
  cardOwner: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  cardBio: { ...Type.body, color: Colors.text, marginTop: Spacing.xs },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: Spacing.sm },
  cardMetaTxt: { ...Type.caption, color: Colors.textMuted },
  empty: { alignItems: "center", padding: Spacing.xl, gap: Spacing.sm },
  emptyTxt: { ...Type.body, color: Colors.textMuted, textAlign: "center" },
});
