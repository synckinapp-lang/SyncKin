import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Group = { id: string; name: string; description: string; rules: string[]; joined?: boolean };
type Post = {
  id: string; type: string; title: string; body: string; media_url: string | null; created_at: string;
  author: { username: string; display_name: string; avatar_url: string | null } | null;
  liked: boolean;
};

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [group, setGroup] = useState<Group | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const g = await api<Group>(`/groups/${id}`);
    setGroup(g);
    const p = await api<Post[]>(`/groups/${id}/posts`);
    setPosts(p);
  }, [id]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleJoin = async () => {
    if (!group) return;
    setGroup({ ...group, joined: !group.joined });
    try { await api(`/groups/${group.id}/join`, { method: "POST" }); } catch {}
  };

  const submit = async () => {
    if (!group || !body.trim()) return;
    setSubmitting(true);
    try {
      await api(`/groups/${group.id}/posts`, { method: "POST", body: { type: "text", title, body } });
      setTitle(""); setBody("");
      await load();
    } finally { setSubmitting(false); }
  };

  if (loading || !group) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="group-detail">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.handle} numberOfLines={1}>{group.name}</Text>
          <View style={{ width: 26 }} />
        </View>

        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={
            <View style={styles.aboutBox}>
              <Text style={styles.groupName}>{group.name}</Text>
              <Text style={styles.groupDesc}>{group.description}</Text>
              <Pressable onPress={toggleJoin} testID="group-toggle-join" style={[styles.joinBtn, group.joined && styles.joinedBtn]}>
                <Text style={[styles.joinTxt, group.joined && styles.joinedTxt]}>{group.joined ? "Leave group" : "Join group"}</Text>
              </Pressable>
              {group.rules?.length ? (
                <View style={styles.rulesBox}>
                  <Text style={styles.rulesTitle}>Group rules</Text>
                  {group.rules.map((r, i) => (
                    <Text key={i} style={styles.rule}>{i + 1}. {r}</Text>
                  ))}
                </View>
              ) : null}

              {group.joined ? (
                <View style={styles.composer}>
                  <TextInput
                    testID="group-post-title"
                    placeholder="Title (optional)"
                    placeholderTextColor={Colors.textSubtle}
                    style={styles.composerTitle}
                    value={title}
                    onChangeText={setTitle}
                  />
                  <TextInput
                    testID="group-post-body"
                    placeholder="Share something with the group…"
                    placeholderTextColor={Colors.textSubtle}
                    style={styles.composerBody}
                    value={body}
                    onChangeText={setBody}
                    multiline
                  />
                  <Pressable testID="group-post-submit" onPress={submit} disabled={submitting || !body.trim()} style={[styles.postBtn, (submitting || !body.trim()) && { opacity: 0.6 }]}>
                    <Text style={styles.postBtnTxt}>{submitting ? "Posting…" : "Post"}</Text>
                  </Pressable>
                </View>
              ) : null}
              <Text style={styles.feedTitle}>Recent posts</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.postCard}>
              <View style={styles.postHead}>
                {item.author?.avatar_url ? (
                  <Image source={{ uri: item.author.avatar_url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
                    <Text style={{ ...Type.captionMed, color: Colors.primary }}>{item.author?.display_name?.[0]?.toUpperCase()}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.authorName}>{item.author?.display_name}</Text>
                  <Text style={styles.authorHandle}>@{item.author?.username}</Text>
                </View>
              </View>
              {item.title ? <Text style={styles.title}>{item.title}</Text> : null}
              {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
              {item.media_url ? <Image source={{ uri: item.media_url }} style={styles.media} /> : null}
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No posts yet. Be the first.</Text>}
          contentContainerStyle={{ paddingBottom: Spacing.xl }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  handle: { ...Type.bodySemi, color: Colors.text, flex: 1, textAlign: "center" },
  aboutBox: { padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  groupName: { ...Type.h2, color: Colors.text },
  groupDesc: { ...Type.body, color: Colors.textMuted, marginTop: Spacing.xs },
  joinBtn: { marginTop: Spacing.md, alignSelf: "flex-start", paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.pill, backgroundColor: Colors.primary, minHeight: 40, justifyContent: "center" },
  joinedBtn: { backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border },
  joinTxt: { ...Type.captionMed, color: Colors.inverse },
  joinedTxt: { color: Colors.textMuted },
  rulesBox: { marginTop: Spacing.lg, padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  rulesTitle: { ...Type.label, color: Colors.primary, marginBottom: 6 },
  rule: { ...Type.caption, color: Colors.text, marginBottom: 4 },
  composer: { marginTop: Spacing.lg, padding: Spacing.md, backgroundColor: Colors.bgSoft, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  composerTitle: { ...Type.bodySemi, color: Colors.text, paddingBottom: Spacing.xs, borderBottomWidth: 1, borderBottomColor: Colors.divider, marginBottom: Spacing.sm },
  composerBody: { ...Type.body, color: Colors.text, minHeight: 60, textAlignVertical: "top" },
  postBtn: { alignSelf: "flex-end", marginTop: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: Colors.primary },
  postBtnTxt: { ...Type.captionMed, color: Colors.inverse },
  feedTitle: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.lg },
  postCard: { padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  postHead: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginBottom: Spacing.sm },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  authorName: { ...Type.bodySemi, color: Colors.text },
  authorHandle: { ...Type.caption, color: Colors.textMuted },
  title: { ...Type.bodySemi, color: Colors.text, marginBottom: 4 },
  body: { ...Type.body, color: Colors.text },
  media: { width: "100%", aspectRatio: 1, borderRadius: Radius.md, marginTop: Spacing.sm, backgroundColor: Colors.bgTint },
  empty: { ...Type.body, color: Colors.textMuted, textAlign: "center", padding: Spacing.xl },
});
