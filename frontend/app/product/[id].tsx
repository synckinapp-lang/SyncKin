import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Image, Linking, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  photos: string[];
  owner_id: string;
  store: {
    id: string;
    name: string;
    paypal_url: string | null;
    owner: { username: string; display_name: string; avatar_url: string | null } | null;
  } | null;
};

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoIdx, setPhotoIdx] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    const p = await api<Product>(`/products/${id}`);
    setProduct(p);
  }, [id]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleBuy = async () => {
    if (!product?.store?.paypal_url) {
      Alert.alert("PayPal not set", "This seller hasn't added a PayPal link yet.");
      return;
    }
    // Build paypal.me URL with amount if it's a paypal.me link
    let url = product.store.paypal_url.trim();
    const isPaypalMe = /paypal\.me\//i.test(url);
    if (isPaypalMe) {
      url = url.replace(/\/+$/, "");
      const hasAmount = /paypal\.me\/[^/]+\/\d/i.test(url);
      if (!hasAmount) url = `${url}/${product.price.toFixed(2)}`;
    }
    try {
      const ok = await Linking.canOpenURL(url);
      if (!ok) throw new Error("cannot open url");
      await Linking.openURL(url);
    } catch {
      Alert.alert("Couldn't open PayPal", `Open this link manually:\n${url}`);
    }
  };

  const handleDelete = () => {
    if (!product) return;
    Alert.alert("Delete listing?", `Remove "${product.title}" from your store?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api(`/products/${product.id}`, { method: "DELETE" });
          router.back();
        },
      },
    ]);
  };

  if (loading || !product) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const isOwner = user?.id === product.owner_id;
  const photos = product.photos?.length ? product.photos : [];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="product-detail">
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.handle} numberOfLines={1}>{product.title}</Text>
        {isOwner ? (
          <Pressable testID="delete-product-btn" onPress={handleDelete} hitSlop={12}>
            <Ionicons name="trash-outline" size={22} color={Colors.accent} />
          </Pressable>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {photos.length > 0 ? (
          <>
            <FlatList
              data={photos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(p, i) => `${i}-${p}`}
              renderItem={({ item }) => (
                <Image source={{ uri: item }} style={styles.photo} resizeMode="cover" />
              )}
              onMomentumScrollEnd={(e) => {
                const w = e.nativeEvent.layoutMeasurement.width;
                setPhotoIdx(Math.round(e.nativeEvent.contentOffset.x / w));
              }}
            />
            {photos.length > 1 ? (
              <View style={styles.dots}>
                {photos.map((_, i) => (
                  <View key={i} style={[styles.dot, i === photoIdx && styles.dotActive]} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <View style={[styles.photo, styles.photoPh]}>
            <Ionicons name="image-outline" size={48} color={Colors.textSubtle} />
          </View>
        )}

        <View style={styles.body}>
          <Text style={styles.title}>{product.title}</Text>
          <Text style={styles.price}>${product.price.toFixed(2)} <Text style={styles.currency}>USD</Text></Text>

          {product.store ? (
            <Pressable
              testID="go-to-store"
              onPress={() => router.push(`/store/${product.store!.id}`)}
              style={styles.storeRow}
            >
              <Ionicons name="storefront-outline" size={16} color={Colors.primary} />
              <Text style={styles.storeName}>{product.store.name}</Text>
              <Text style={styles.storeOwner}>· @{product.store.owner?.username}</Text>
            </Pressable>
          ) : null}

          {product.description ? (
            <>
              <Text style={styles.label}>ABOUT</Text>
              <Text style={styles.description}>{product.description}</Text>
            </>
          ) : null}

          <View style={styles.paypalCard}>
            <Ionicons name="logo-paypal" size={20} color={Colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.paypalTitle}>PayPal checkout</Text>
              <Text style={styles.paypalSub}>You&apos;ll be redirected to PayPal to pay the seller directly. SyncKin never handles your money.</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable
          testID="buy-now-btn"
          onPress={handleBuy}
          style={[styles.buyBtn, !product.store?.paypal_url && { opacity: 0.5 }]}
          disabled={!product.store?.paypal_url}
        >
          <Ionicons name="logo-paypal" size={18} color={Colors.inverse} />
          <Text style={styles.buyBtnTxt}>
            {product.store?.paypal_url ? `Pay $${product.price.toFixed(2)} with PayPal` : "PayPal not configured"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  handle: { ...Type.bodySemi, color: Colors.text, flex: 1, textAlign: "center" },
  photo: { width: 412, height: 412, backgroundColor: Colors.bgTint },
  photoPh: { alignSelf: "center", alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 6, alignSelf: "center", marginTop: Spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  dotActive: { backgroundColor: Colors.primary, width: 18 },
  body: { padding: Spacing.lg },
  title: { ...Type.h2, color: Colors.text },
  price: { ...Type.h3, color: Colors.primary, marginTop: Spacing.xs },
  currency: { ...Type.caption, color: Colors.textMuted },
  storeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: Spacing.md, padding: Spacing.sm, backgroundColor: Colors.bgSoft, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border },
  storeName: { ...Type.bodySemi, color: Colors.text },
  storeOwner: { ...Type.caption, color: Colors.textMuted },
  label: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.xl, marginBottom: 6 },
  description: { ...Type.body, color: Colors.text },
  paypalCard: { flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.xl, padding: Spacing.md, backgroundColor: Colors.accentLight, borderRadius: Radius.md },
  paypalTitle: { ...Type.bodySemi, color: Colors.accent },
  paypalSub: { ...Type.caption, color: Colors.accent, marginTop: 2 },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: Spacing.lg, paddingBottom: Spacing.xl, backgroundColor: Colors.bg, borderTopWidth: 1, borderTopColor: Colors.divider },
  buyBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: Spacing.sm, paddingVertical: 16, borderRadius: Radius.pill, backgroundColor: Colors.accent, minHeight: 52 },
  buyBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
});
