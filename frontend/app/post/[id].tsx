import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Comment = { id: string; text: string; created_at: string; author: { username: string; display_name: string; avatar_url: string | null } };

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const list = await api<Comment[]>(`/posts/${id}/comments`, { auth: true });
    setComments(list);
  }, [id]);

  useEffect(() => { (async () => { await load(); setLoading(false); })(); }, [load]);

  const submit = async () => {
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      await api(`/posts/${id}/comments`, { method: "POST", body: { text: text.trim() } });
      setText("");
      await load();
    } finally { setSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="post-detail">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>Comments</Text>
          <View style={{ width: 26 }} />
        </View>
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 48 }} />
        ) : (
          <FlatList
            data={comments}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <View style={styles.commentRow}>
                {item.author?.avatar_url ? (
                  <Image source={{ uri: item.author.avatar_url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" }]}>
                    <Text style={{ ...Type.captionMed, color: Colors.primary }}>{item.author?.display_name?.[0]?.toUpperCase()}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.authorName}>{item.author?.display_name} <Text style={styles.authorHandle}>@{item.author?.username}</Text></Text>
                  <Text style={styles.commentText}>{item.text}</Text>
                </View>
              </View>
            )}
            ListEmptyComponent={<Text style={styles.empty}>No comments yet. Start the conversation.</Text>}
            contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 100 }}
          />
        )}
        <View style={styles.inputBar}>
          <TextInput
            testID="comment-input"
            placeholder="Add a comment…"
            placeholderTextColor={Colors.textSubtle}
            style={styles.input}
            value={text}
            onChangeText={setText}
          />
          <Pressable testID="comment-send" onPress={submit} disabled={submitting || !text.trim()} style={[styles.sendBtn, (!text.trim() || submitting) && { opacity: 0.5 }]}>
            <Ionicons name="send" size={20} color={Colors.inverse} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  title: { ...Type.bodySemi, color: Colors.text },
  commentRow: { flexDirection: "row", gap: Spacing.sm, marginBottom: Spacing.md },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  authorName: { ...Type.bodySemi, color: Colors.text },
  authorHandle: { ...Type.caption, color: Colors.textMuted },
  commentText: { ...Type.body, color: Colors.text, marginTop: 2 },
  empty: { ...Type.body, color: Colors.textMuted, textAlign: "center", padding: Spacing.xl },
  inputBar: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.divider, backgroundColor: Colors.bg },
  input: { flex: 1, ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderRadius: Radius.pill, paddingHorizontal: Spacing.md, paddingVertical: 10, borderWidth: 1, borderColor: Colors.border, minHeight: 40 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
});
