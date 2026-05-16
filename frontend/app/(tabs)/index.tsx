import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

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

export default function ForYou() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<Post[]>("/posts/feed");
      setPosts(data);
    } catch (e) {
      console.warn(e);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await load();
      setLoading(false);
    })();
  }, [load]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const toggle = async (id: string, action: "like" | "save") => {
    setPosts((cur) =>
      cur.map((p) => (p.id === id ? { ...p, [action === "like" ? "liked" : "saved"]: !(action === "like" ? p.liked : p.saved) } : p))
    );
    try {
      await api(`/posts/${id}/${action}`, { method: "POST" });
    } catch {
      // revert on failure
      setPosts((cur) =>
        cur.map((p) => (p.id === id ? { ...p, [action === "like" ? "liked" : "saved"]: !(action === "like" ? p.liked : p.saved) } : p))
      );
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <Header user={user} />
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="for-you-screen">
      <Header user={user} />
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: Spacing.xl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        renderItem={({ item }) => <PostCard post={item} onLike={() => toggle(item.id, "like")} onSave={() => toggle(item.id, "save")} />}
        ListEmptyComponent={<Text style={styles.empty}>No posts yet. Be the first to share.</Text>}
      />
      <Pressable
        testID="fab-create-post"
        onPress={() => router.push("/create-post")}
        style={styles.fab}
      >
        <Ionicons name="add" size={28} color={Colors.inverse} />
      </Pressable>
    </SafeAreaView>
  );
}

function Header({ user }: { user: any }) {
  return (
    <View style={styles.header}>
      <Image
        source={{ uri: "https://customer-assets.emergentagent.com/job_neurokind-app/artifacts/ojs1129i_2-removebg-preview-2-removebg-preview.png" }}
        style={styles.headerLogo}
        resizeMode="contain"
      />
      <Pressable
        testID="header-profile-btn"
        onPress={() => router.push(`/profile/${user?.username}`)}
        style={styles.avatarBtn}
      >
        {user?.avatar_url ? (
          <Image source={{ uri: user.avatar_url }} style={styles.avatarImg} />
        ) : (
          <View style={[styles.avatarImg, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
            <Text style={styles.avatarInitial}>{(user?.display_name?.[0] || "?").toUpperCase()}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

function PostCard({ post, onLike, onSave }: { post: Post; onLike: () => void; onSave: () => void }) {
  return (
    <View style={styles.card} testID={`post-${post.id}`}>
      <Pressable
        style={styles.row}
        onPress={() => post.author && router.push(`/profile/${post.author.username}`)}
      >
        {post.author?.avatar_url ? (
          <Image source={{ uri: post.author.avatar_url }} style={styles.smallAvatar} />
        ) : (
          <View style={[styles.smallAvatar, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
            <Text style={styles.smallAvatarInitial}>{post.author?.display_name?.[0]?.toUpperCase()}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{post.author?.display_name}</Text>
          <Text style={styles.handle}>@{post.author?.username}</Text>
        </View>
      </Pressable>

      {post.media_url ? (
        <Image source={{ uri: post.media_url }} style={styles.media} resizeMode="cover" />
      ) : null}

      {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}
      {post.hashtags?.length ? (
        <View style={styles.tagRow}>
          {post.hashtags.map((t) => (
            <Text key={t} style={styles.tag}>#{t}</Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable testID={`like-${post.id}`} onPress={onLike} style={styles.actionBtn} hitSlop={8}>
          <Ionicons name={post.liked ? "heart" : "heart-outline"} size={24} color={post.liked ? Colors.accent : Colors.text} />
        </Pressable>
        <Pressable testID={`comment-${post.id}`} onPress={() => router.push(`/post/${post.id}`)} style={styles.actionBtn} hitSlop={8}>
          <Ionicons name="chatbubble-outline" size={22} color={Colors.text} />
        </Pressable>
        <Pressable testID={`share-${post.id}`} style={styles.actionBtn} hitSlop={8}>
          <Ionicons name="paper-plane-outline" size={22} color={Colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable testID={`save-${post.id}`} onPress={onSave} style={styles.actionBtn} hitSlop={8}>
          <Ionicons name={post.saved ? "bookmark" : "bookmark-outline"} size={22} color={post.saved ? Colors.primary : Colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  headerLogo: { width: 130, height: 44 },
  brand: { ...Type.h2, color: Colors.text },
  brandSub: { ...Type.label, color: Colors.primary, marginTop: -2 },
  avatarBtn: { width: 40, height: 40, borderRadius: 20, overflow: "hidden" },
  avatarImg: { width: 40, height: 40, borderRadius: 20 },
  avatarInitial: { ...Type.bodySemi, color: Colors.primary },
  card: { padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  row: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginBottom: Spacing.sm },
  smallAvatar: { width: 36, height: 36, borderRadius: 18 },
  smallAvatarInitial: { ...Type.bodySemi, color: Colors.primary },
  name: { ...Type.bodySemi, color: Colors.text },
  handle: { ...Type.caption, color: Colors.textMuted },
  media: { width: "100%", aspectRatio: 1, borderRadius: Radius.md, marginTop: Spacing.xs, backgroundColor: Colors.bgTint },
  caption: { ...Type.body, color: Colors.text, marginTop: Spacing.sm },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs, marginTop: Spacing.xs },
  tag: { ...Type.captionMed, color: Colors.primary },
  actions: { flexDirection: "row", alignItems: "center", gap: Spacing.md, marginTop: Spacing.sm },
  actionBtn: { padding: 6, minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center" },
  fab: {
    position: "absolute", right: Spacing.lg, bottom: Spacing.lg,
    width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  empty: { ...Type.body, color: Colors.textMuted, textAlign: "center", padding: Spacing.xl },
});
