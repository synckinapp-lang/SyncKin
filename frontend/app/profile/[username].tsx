import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Profile = {
  id: string;
  display_name: string;
  username: string;
  bio: string;
  avatar_url: string | null;
  fundraiser_enabled: boolean;
  fundraiser_goal: number;
  fundraiser_raised: number;
  fundraiser_paypal_url: string | null;
  progress_enabled: boolean;
  progress_percent: number;
  is_following?: boolean;
  is_friend?: boolean;
  is_self?: boolean;
};

const TABS = ["Posts", "Events", "Store", "Projects"] as const;
type Tab = typeof TABS[number];

export default function ProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("Posts");
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!username) return;
    try {
      const p = await api<Profile>(`/users/${username}`);
      setProfile(p);
      const list = await api<any[]>(`/posts/by/${username}`);
      setPosts(list);
      const s = await api<any>(`/stores/by-user/${username}`);
      setStore(s);
      if (s) {
        const prods = await api<any[]>(`/stores/${s.id}/products`);
        setStoreProducts(prods);
      } else {
        setStoreProducts([]);
      }
      const evs = await api<any[]>(`/events/by/${username}`);
      setEvents(evs);
    } catch (e) {
      console.warn(e);
    }
  }, [username]);

  useEffect(() => {
    (async () => { await load(); setLoading(false); })();
  }, [load]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleFollow = async () => {
    if (!profile) return;
    setProfile({ ...profile, is_following: !profile.is_following });
    try { await api(`/users/${profile.username}/follow`, { method: "POST" }); } catch { setProfile({ ...profile }); }
  };
  const toggleFriend = async () => {
    if (!profile) return;
    setProfile({ ...profile, is_friend: !profile.is_friend });
    try { await api(`/users/${profile.username}/friend`, { method: "POST" }); } catch { setProfile({ ...profile }); }
  };

  if (loading || !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const fundraiserPct = profile.fundraiser_goal > 0
    ? Math.min(100, Math.round((profile.fundraiser_raised / profile.fundraiser_goal) * 100))
    : 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="profile-screen">
      <View style={styles.headerBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.handle}>@{profile.username}</Text>
        {profile.is_self ? (
          <Pressable onPress={async () => { await logout(); router.replace("/onboarding/landing"); }} hitSlop={12} testID="logout-btn">
            <Ionicons name="log-out-outline" size={24} color={Colors.text} />
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: Spacing.xl }}>
        <View style={styles.headerArea}>
          {profile.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
              <Text style={styles.avatarInitial}>{profile.display_name[0]?.toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.name}>{profile.display_name}</Text>
          <Text style={styles.usernameSm}>@{profile.username}</Text>
          {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

          {!profile.is_self ? (
            <View style={styles.btnRow}>
              <Pressable testID="follow-btn" onPress={toggleFollow} style={[styles.actionBtn, profile.is_following && styles.actionBtnActive]}>
                <Text style={[styles.actionBtnTxt, profile.is_following && styles.actionBtnTxtActive]}>{profile.is_following ? "Following" : "Follow"}</Text>
              </Pressable>
              <Pressable testID="friend-btn" onPress={toggleFriend} style={[styles.actionBtn, profile.is_friend && styles.actionBtnActive]}>
                <Text style={[styles.actionBtnTxt, profile.is_friend && styles.actionBtnTxtActive]}>{profile.is_friend ? "Friends" : "Friends"}</Text>
              </Pressable>
              <Pressable testID="message-btn" style={styles.actionBtn}>
                <Text style={styles.actionBtnTxt}>Message</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable testID="edit-profile-btn" onPress={() => router.push("/profile-edit")} style={[styles.actionBtn, { alignSelf: "center", marginTop: Spacing.md, paddingHorizontal: Spacing.xl }]}>
              <Text style={styles.actionBtnTxt}>Edit profile</Text>
            </Pressable>
          )}

          {profile.fundraiser_enabled && profile.fundraiser_goal > 0 ? (
            <View style={styles.fundBox} testID="fundraiser-bar">
              <View style={styles.fundRow}>
                <Text style={styles.fundLabel}>Fundraiser</Text>
                <Text style={styles.fundAmt}>${profile.fundraiser_raised} / ${profile.fundraiser_goal}</Text>
              </View>
              <View style={styles.fundTrack}>
                <View style={[styles.fundFill, { width: `${fundraiserPct}%` }]} />
              </View>
              {profile.fundraiser_paypal_url ? (
                <Text style={styles.payText} numberOfLines={1}>PayPal: {profile.fundraiser_paypal_url}</Text>
              ) : null}
            </View>
          ) : null}

          {profile.progress_enabled ? (
            <View style={styles.progBox} testID="progress-bar">
              <View style={styles.fundRow}>
                <Text style={styles.fundLabel}>Project progress</Text>
                <Text style={styles.progAmt}>{profile.progress_percent}%</Text>
              </View>
              <View style={styles.progTrack}>
                <View style={[styles.progFill, { width: `${profile.progress_percent}%` }]} />
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.tabRow}>
          {TABS.map((t) => (
            <Pressable key={t} testID={`profile-tab-${t.toLowerCase()}`} onPress={() => setTab(t)} style={[styles.tabBtn, tab === t && styles.tabBtnActive]}>
              <Text style={[styles.tabTxt, tab === t && styles.tabTxtActive]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {tab === "Posts" ? (
          posts.length === 0 ? (
            <Text style={styles.empty}>No posts yet.</Text>
          ) : (
            <View style={styles.grid}>
              {posts.map((p) => (
                p.media_url ? (
                  <Pressable key={p.id} style={styles.gridItem} onPress={() => router.push(`/post/${p.id}`)}>
                    <Image source={{ uri: p.media_url }} style={styles.gridImg} />
                  </Pressable>
                ) : (
                  <Pressable key={p.id} style={[styles.gridItem, styles.gridText]} onPress={() => router.push(`/post/${p.id}`)}>
                    <Text numberOfLines={4} style={styles.gridTextContent}>{p.caption}</Text>
                  </Pressable>
                )
              ))}
            </View>
          )
        ) : tab === "Events" ? (
          events.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTxt}>
                {profile.is_self ? "You haven't hosted any events yet." : "No events yet."}
              </Text>
              {profile.is_self ? (
                <Pressable
                  testID="host-event-from-profile"
                  onPress={() => router.push("/event/new")}
                  style={[profStoreStyles.openBtn, { marginTop: Spacing.md }]}
                >
                  <Text style={profStoreStyles.openBtnTxt}>Host an event</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={{ padding: Spacing.lg, gap: Spacing.md }}>
              {events.map((e: any) => (
                <Pressable
                  key={e.id}
                  testID={`profile-event-${e.id}`}
                  onPress={() => router.push(`/event/${e.id}`)}
                  style={profEventStyles.card}
                >
                  {e.cover_url ? (
                    <Image source={{ uri: e.cover_url }} style={profEventStyles.cover} />
                  ) : (
                    <View style={[profEventStyles.cover, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
                      <Ionicons name="calendar-outline" size={24} color={Colors.primary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={profEventStyles.evtDate}>
                      {new Date(e.starts_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {new Date(e.starts_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </Text>
                    <Text style={profEventStyles.evtTitle} numberOfLines={2}>{e.title}</Text>
                    <Text style={profEventStyles.evtMeta}>
                      {e.format === "online" ? "Online" : e.location_address} · {e.cost_type === "paid" ? `$${e.cost_amount.toFixed(0)}` : "Free"}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )
        ) : tab === "Store" ? (
          store ? (
            <View>
              <Pressable
                testID="profile-store-card"
                onPress={() => router.push(`/store/${store.id}`)}
                style={profStoreStyles.card}
              >
                {store.banner_url ? (
                  <Image source={{ uri: store.banner_url }} style={profStoreStyles.banner} />
                ) : (
                  <View style={[profStoreStyles.banner, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
                    <Ionicons name="storefront-outline" size={32} color={Colors.primary} />
                  </View>
                )}
                <View style={profStoreStyles.cardBody}>
                  <Text style={profStoreStyles.storeName}>{store.name}</Text>
                  {store.bio ? <Text style={profStoreStyles.storeBio} numberOfLines={2}>{store.bio}</Text> : null}
                </View>
              </Pressable>
              <View style={styles.grid}>
                {storeProducts.map((p: any) => (
                  <Pressable key={p.id} style={styles.gridItem} onPress={() => router.push(`/product/${p.id}`)}>
                    {p.photos?.[0] ? (
                      <Image source={{ uri: p.photos[0] }} style={styles.gridImg} />
                    ) : (
                      <View style={[styles.gridImg, { backgroundColor: Colors.bgTint, alignItems: "center", justifyContent: "center" }]}>
                        <Ionicons name="image-outline" size={24} color={Colors.textSubtle} />
                      </View>
                    )}
                    <Text numberOfLines={1} style={profStoreStyles.priceTag}>${p.price.toFixed(2)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTxt}>
                {profile.is_self ? "You haven't opened a store yet." : "No store yet."}
              </Text>
              {profile.is_self ? (
                <Pressable
                  testID="open-store-from-profile"
                  onPress={() => router.push("/store/edit")}
                  style={[profStoreStyles.openBtn, { marginTop: Spacing.md }]}
                >
                  <Text style={profStoreStyles.openBtnTxt}>Open my store</Text>
                </Pressable>
              ) : null}
            </View>
          )
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>{tab} coming soon.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  handle: { ...Type.bodySemi, color: Colors.text },
  headerArea: { alignItems: "center", padding: Spacing.lg },
  avatar: { width: 100, height: 100, borderRadius: 50, marginBottom: Spacing.md },
  avatarInitial: { ...Type.h1, color: Colors.primary },
  name: { ...Type.h2, color: Colors.text, textAlign: "center" },
  usernameSm: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
  bio: { ...Type.body, color: Colors.textMuted, textAlign: "center", marginTop: Spacing.sm, paddingHorizontal: Spacing.md },
  btnRow: { flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.md, justifyContent: "center" },
  actionBtn: { paddingHorizontal: Spacing.md, paddingVertical: 10, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgSoft, minHeight: 40, justifyContent: "center" },
  actionBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  actionBtnTxt: { ...Type.captionMed, color: Colors.text },
  actionBtnTxtActive: { color: Colors.inverse },
  fundBox: { width: "100%", marginTop: Spacing.lg, padding: Spacing.md, backgroundColor: Colors.accentLight, borderRadius: Radius.md },
  fundRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  fundLabel: { ...Type.label, color: Colors.accent },
  fundAmt: { ...Type.captionMed, color: Colors.accent },
  fundTrack: { height: 8, backgroundColor: "#F2D5D5", borderRadius: 4, overflow: "hidden" },
  fundFill: { height: 8, backgroundColor: Colors.accent, borderRadius: 4 },
  payText: { ...Type.caption, color: Colors.textMuted, marginTop: 6 },
  progBox: { width: "100%", marginTop: Spacing.md, padding: Spacing.md, backgroundColor: Colors.primaryLight, borderRadius: Radius.md },
  progAmt: { ...Type.captionMed, color: Colors.primary },
  progTrack: { height: 8, backgroundColor: "#E8F0D1", borderRadius: 4, overflow: "hidden" },
  progFill: { height: 8, backgroundColor: Colors.primary, borderRadius: 4 },
  tabRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: Colors.divider, marginTop: Spacing.md },
  tabBtn: { flex: 1, paddingVertical: Spacing.md, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabBtnActive: { borderBottomColor: Colors.primary },
  tabTxt: { ...Type.captionMed, color: Colors.textMuted },
  tabTxtActive: { color: Colors.text },
  empty: { padding: Spacing.xl, alignItems: "center" },
  emptyTxt: { ...Type.body, color: Colors.textMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 2 },
  gridItem: { width: "33.33%", aspectRatio: 1, padding: 1 },
  gridImg: { width: "100%", height: "100%", backgroundColor: Colors.bgTint, borderRadius: 4 },
  gridText: { backgroundColor: Colors.bgSoft, padding: Spacing.sm, justifyContent: "center", borderRadius: 4 },
  gridTextContent: { ...Type.caption, color: Colors.text },
});

const profStoreStyles = StyleSheet.create({
  card: { margin: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: "hidden" },
  banner: { width: "100%", height: 120, backgroundColor: Colors.bgTint },
  cardBody: { padding: Spacing.md },
  storeName: { ...Type.h3, color: Colors.text },
  storeBio: { ...Type.caption, color: Colors.textMuted, marginTop: 4 },
  priceTag: { position: "absolute", left: 6, bottom: 6, ...Type.label, color: Colors.inverse, backgroundColor: Colors.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  openBtn: { paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.pill, backgroundColor: Colors.primary, minHeight: 40, justifyContent: "center" },
  openBtnTxt: { ...Type.captionMed, color: Colors.inverse },
});

const profEventStyles = StyleSheet.create({
  card: { flexDirection: "row", gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bg, alignItems: "center" },
  cover: { width: 72, height: 72, borderRadius: Radius.sm, backgroundColor: Colors.bgTint },
  evtDate: { ...Type.label, color: Colors.primary },
  evtTitle: { ...Type.bodySemi, color: Colors.text, marginTop: 2 },
  evtMeta: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
});
