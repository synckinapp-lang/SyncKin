import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Dimensions, FlatList, Image, Pressable, RefreshControl,
  StyleSheet, Text, View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { TopPills } from "@/src/components/TopPills";
import { MediaView } from "@/src/components/MediaView";

type Post = {
  id: string;
  type: "text" | "image" | "video";
  caption: string;
  hashtags: string[];
  media_url: string | null;
  created_at: string;
  liked: boolean;
  saved: boolean;
  author: { id: string; username: string; display_name: string; avatar_url: string | null } | null;
};

const LOGO = "https://customer-assets.emergentagent.com/job_neurokind-app/artifacts/ojs1129i_2-removebg-preview-2-removebg-preview.png";

export default function ForYou() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = Dimensions.get("window");
  // Account for header (48) + top pills (~52) + bottom tab (~64) + safe areas
  const cardHeight = Math.max(520, screenHeight - 180 - insets.top - insets.bottom);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await api<Post[]>("/posts/feed");
      setPosts(data);
    } catch (e) {
      console.warn(e);
    }
  }, []);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const toggle = async (id: string, action: "like" | "save") => {
    setPosts((cur) =>
      cur.map((p) => (p.id === id ? { ...p, [action === "like" ? "liked" : "saved"]: !(action === "like" ? p.liked : p.saved) } : p))
    );
    try {
      await api(`/posts/${id}/${action}`, { method: "POST" });
    } catch {
      setPosts((cur) =>
        cur.map((p) => (p.id === id ? { ...p, [action === "like" ? "liked" : "saved"]: !(action === "like" ? p.liked : p.saved) } : p))
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="for-you-screen">
      <View style={styles.header}>
        <Image source={{ uri: LOGO }} style={styles.headerLogo} resizeMode="contain" />
      </View>
      <TopPills active="foryou" />

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          showsVerticalScrollIndicator={false}
          snapToInterval={cardHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          onMomentumScrollEnd={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.y / cardHeight);
            setActiveIndex(i);
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          renderItem={({ item, index }) => (
            <PostCard
              post={item}
              height={cardHeight}
              isActive={index === activeIndex}
              onLike={() => toggle(item.id, "like")}
              onSave={() => toggle(item.id, "save")}
            />
          )}
          ListEmptyComponent={
            <View style={[styles.empty, { height: cardHeight }]}>
              <Text style={styles.emptyText}>No posts yet.</Text>
              <Text style={styles.emptySub}>Tap the + to share something.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function PostCard({ post, height, isActive, onLike, onSave }: { post: Post; height: number; isActive: boolean; onLike: () => void; onSave: () => void }) {
  const hasMedia = !!post.media_url;
  return (
    <View style={[styles.card, { height }]} testID={`post-${post.id}`}>
      {hasMedia ? (
        <View style={StyleSheet.absoluteFill}>
          <MediaView
            uri={post.media_url!}
            type={post.type === "video" ? "video" : "image"}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            autoplay={isActive}
            muted
            loop
          />
        </View>
      ) : (
        <View style={styles.textPostWrap}>
          <Text style={styles.textPostBody}>{post.caption}</Text>
          {post.hashtags?.length ? (
            <View style={styles.textPostTags}>
              {post.hashtags.map((t) => (
                <Text key={t} style={styles.textPostTag}>#{t}</Text>
              ))}
            </View>
          ) : null}
        </View>
      )}

      {hasMedia ? <View style={styles.overlay} pointerEvents="none" /> : null}

      <View style={styles.bottomInfo} pointerEvents="box-none">
        <Pressable
          style={styles.authorRow}
          onPress={() => post.author && router.push(`/profile/${post.author.username}`)}
        >
          {post.author?.avatar_url ? (
            <Image source={{ uri: post.author.avatar_url }} style={styles.authorAvatar} />
          ) : (
            <View style={[styles.authorAvatar, styles.authorAvatarPh]}>
              <Text style={styles.authorInitial}>{post.author?.display_name?.[0]?.toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={hasMedia ? styles.authorNameOnMedia : styles.authorName}>{post.author?.display_name}</Text>
            <Text style={hasMedia ? styles.authorHandleOnMedia : styles.authorHandle}>@{post.author?.username}</Text>
          </View>
        </Pressable>
        {hasMedia && post.caption ? (
          <Text style={styles.captionOnMedia} numberOfLines={3}>{post.caption}</Text>
        ) : null}
        {hasMedia && post.hashtags?.length ? (
          <View style={styles.tagRowOnMedia}>
            {post.hashtags.map((t) => (
              <Text key={t} style={styles.tagOnMedia}>#{t}</Text>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.actions} pointerEvents="box-none">
        <ActionBtn
          icon={post.liked ? "heart" : "heart-outline"}
          color={post.liked ? Colors.accent : (hasMedia ? Colors.inverse : Colors.text)}
          onPress={onLike}
          testID={`like-${post.id}`}
        />
        <ActionBtn
          icon="chatbubble-outline"
          color={hasMedia ? Colors.inverse : Colors.text}
          onPress={() => router.push(`/post/${post.id}`)}
          testID={`comment-${post.id}`}
        />
        <ActionBtn
          icon="paper-plane-outline"
          color={hasMedia ? Colors.inverse : Colors.text}
          onPress={() => {}}
          testID={`share-${post.id}`}
        />
        <ActionBtn
          icon={post.saved ? "bookmark" : "bookmark-outline"}
          color={post.saved ? Colors.primary : (hasMedia ? Colors.inverse : Colors.text)}
          onPress={onSave}
          testID={`save-${post.id}`}
        />
      </View>
    </View>
  );
}

function ActionBtn({ icon, color, onPress, testID }: any) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={styles.actionBtn}
      hitSlop={8}
    >
      <Ionicons name={icon} size={28} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xs, alignItems: "center" },
  headerLogo: { width: 110, height: 36 },
  card: {
    width: "100%",
    backgroundColor: Colors.bgSoft,
    position: "relative",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.18)" },
  // Centered text post
  textPostWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
    paddingBottom: 200,
  },
  textPostBody: { ...Type.h2, color: Colors.text, textAlign: "center", lineHeight: 36 },
  textPostTags: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm, marginTop: Spacing.lg, justifyContent: "center" },
  textPostTag: { ...Type.bodySemi, color: Colors.primary },
  bottomInfo: { padding: Spacing.lg, paddingRight: 80, gap: Spacing.xs },
  authorRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  authorAvatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: Colors.inverse },
  authorAvatarPh: { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  authorInitial: { ...Type.bodySemi, color: Colors.primary },
  authorName: { ...Type.bodySemi, color: Colors.text },
  authorHandle: { ...Type.caption, color: Colors.textMuted },
  authorNameOnMedia: { ...Type.bodySemi, color: Colors.inverse },
  authorHandleOnMedia: { ...Type.caption, color: "rgba(255,255,255,0.85)" },
  captionOnMedia: { ...Type.body, color: Colors.inverse, marginTop: Spacing.xs },
  tagRowOnMedia: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs, marginTop: 2 },
  tagOnMedia: { ...Type.captionMed, color: Colors.inverse },
  actions: {
    position: "absolute",
    right: Spacing.md,
    bottom: Spacing.lg,
    alignItems: "center",
    gap: Spacing.md,
  },
  actionBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", justifyContent: "center", gap: Spacing.sm, padding: Spacing.xl },
  emptyText: { ...Type.h2, color: Colors.text, textAlign: "center" },
  emptySub: { ...Type.body, color: Colors.textMuted, textAlign: "center" },
});
