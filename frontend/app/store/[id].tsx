import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Store = {
  id: string;
  name: string;
  bio: string;
  banner_url: string | null;
  paypal_url: string | null;
  owner: { id: string; username: string; display_name: string; avatar_url: string | null } | null;
};

type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  photos: string[];
  store_id: string;
};

export default function StoreDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const s = await api<Store>(`/stores/${id}`);
    setStore(s);
    const p = await api<Product[]>(`/stores/${id}/products`);
    setProducts(p);
  }, [id]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (loading || !store) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const isOwner = user?.id === store.owner?.id;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="store-detail">
      <View style={styles.headerBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.handle} numberOfLines={1}>{store.name}</Text>
        {isOwner ? (
          <Pressable testID="edit-store-btn" onPress={() => router.push("/store/edit")} hitSlop={12}>
            <Ionicons name="create-outline" size={24} color={Colors.text} />
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: Spacing.md, paddingHorizontal: Spacing.lg }}
        contentContainerStyle={{ paddingBottom: Spacing.xl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListHeaderComponent={
          <View>
            {store.banner_url ? (
              <Image source={{ uri: store.banner_url }} style={styles.banner} />
            ) : (
              <View style={[styles.banner, styles.bannerPh]}>
                <Ionicons name="storefront-outline" size={48} color={Colors.primary} />
              </View>
            )}
            <View style={styles.about}>
              <Text style={styles.storeName}>{store.name}</Text>
              <Pressable onPress={() => store.owner && router.push(`/profile/${store.owner.username}`)}>
                <Text style={styles.byline}>by @{store.owner?.username}</Text>
              </Pressable>
              {store.bio ? <Text style={styles.bio}>{store.bio}</Text> : null}

              {store.paypal_url ? (
                <View style={styles.paypalNote}>
                  <Ionicons name="logo-paypal" size={16} color={Colors.accent} />
                  <Text style={styles.paypalText} numberOfLines={1}>
                    Payments via {store.paypal_url}
                  </Text>
                </View>
              ) : null}

              {isOwner ? (
                <Pressable testID="add-product-btn" onPress={() => router.push(`/product/new?store=${store.id}`)} style={styles.addBtn}>
                  <Ionicons name="add" size={20} color={Colors.inverse} />
                  <Text style={styles.addBtnTxt}>Add a listing</Text>
                </Pressable>
              ) : null}

              <Text style={styles.sectionLabel}>LISTINGS</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            testID={`product-${item.id}`}
            onPress={() => router.push(`/product/${item.id}`)}
            style={styles.tile}
          >
            {item.photos?.[0] ? (
              <Image source={{ uri: item.photos[0] }} style={styles.tileImg} />
            ) : (
              <View style={[styles.tileImg, styles.tileImgPh]}>
                <Ionicons name="image-outline" size={28} color={Colors.textSubtle} />
              </View>
            )}
            <Text style={styles.tileTitle} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.tilePrice}>${item.price.toFixed(2)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>No listings yet.</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  headerBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  handle: { ...Type.bodySemi, color: Colors.text, flex: 1, textAlign: "center" },
  banner: { width: "100%", height: 180, backgroundColor: Colors.bgTint },
  bannerPh: { alignItems: "center", justifyContent: "center" },
  about: { padding: Spacing.lg },
  storeName: { ...Type.h1, color: Colors.text },
  byline: { ...Type.caption, color: Colors.textMuted, marginTop: 4 },
  bio: { ...Type.body, color: Colors.text, marginTop: Spacing.sm },
  paypalNote: {
    flexDirection: "row", alignItems: "center", gap: Spacing.xs,
    marginTop: Spacing.md, padding: Spacing.sm,
    backgroundColor: Colors.accentLight, borderRadius: Radius.sm,
  },
  paypalText: { ...Type.caption, color: Colors.accent, flex: 1 },
  addBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
    marginTop: Spacing.md, paddingVertical: 12, borderRadius: Radius.pill, backgroundColor: Colors.primary,
    minHeight: 44,
  },
  addBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
  sectionLabel: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.xl, marginBottom: -Spacing.sm },
  tile: { flex: 1, gap: 4 },
  tileImg: { width: "100%", aspectRatio: 1, borderRadius: Radius.md, backgroundColor: Colors.bgTint },
  tileImgPh: { alignItems: "center", justifyContent: "center" },
  tileTitle: { ...Type.bodyMedium, color: Colors.text, marginTop: 4 },
  tilePrice: { ...Type.bodySemi, color: Colors.primary },
  empty: { padding: Spacing.xl, alignItems: "center" },
  emptyTxt: { ...Type.body, color: Colors.textMuted },
});
