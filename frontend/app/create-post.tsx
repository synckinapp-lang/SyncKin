import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api, isCloudinaryConfigured, uploadToCloudinary } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function CreatePost() {
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [media, setMedia] = useState<{ uri: string; type: "image" | "video" } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async (kind: "image" | "video") => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      if (!perm.canAskAgain) {
        Alert.alert("Permission needed", "Please enable photo library access in Settings to attach media.");
      } else {
        Alert.alert("Permission needed", "We need access to your photos so you can attach media.");
      }
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === "video" ? ["videos"] : ["images"],
      quality: 0.8,
    });
    if (!r.canceled && r.assets[0]?.uri) {
      setMedia({ uri: r.assets[0].uri, type: kind });
    }
  };

  const submit = async () => {
    setErr(null);
    if (!caption.trim() && !media) {
      setErr("Add a caption or media to post.");
      return;
    }
    setSubmitting(true);
    try {
      let media_url: string | null = null;
      if (media) {
        if (!isCloudinaryConfigured()) {
          setErr("Media uploads aren't enabled yet (Cloudinary not configured). You can still post text.");
          setSubmitting(false);
          return;
        }
        setUploading(true);
        media_url = await uploadToCloudinary(media.uri, media.type);
        setUploading(false);
      }
      const tags = hashtags
        .split(/[\s,]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
      await api("/posts", {
        method: "POST",
        body: { type: media ? media.type : "text", caption: caption.trim(), hashtags: tags, media_url },
      });
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Could not create post");
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="create-post-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>New post</Text>
          <Pressable testID="post-submit" onPress={submit} disabled={submitting} style={[styles.shareBtn, submitting && { opacity: 0.6 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.shareTxt}>Share</Text>}
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.lg }}>
          <TextInput
            testID="post-caption"
            placeholder="What's on your mind?"
            placeholderTextColor={Colors.textSubtle}
            style={styles.caption}
            value={caption}
            onChangeText={setCaption}
            multiline
          />

          {media ? (
            <View style={styles.mediaWrap}>
              <Image source={{ uri: media.uri }} style={styles.mediaImg} />
              <Pressable onPress={() => setMedia(null)} style={styles.mediaClear}>
                <Ionicons name="close-circle" size={28} color={Colors.text} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.attachRow}>
            <Pressable testID="attach-image" onPress={() => pick("image")} style={styles.attachBtn}>
              <Ionicons name="image-outline" size={22} color={Colors.primary} />
              <Text style={styles.attachTxt}>Photo</Text>
            </Pressable>
            <Pressable testID="attach-video" onPress={() => pick("video")} style={styles.attachBtn}>
              <Ionicons name="videocam-outline" size={22} color={Colors.primary} />
              <Text style={styles.attachTxt}>Video</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Hashtags</Text>
          <TextInput
            testID="post-hashtags"
            placeholder="#calm #neurodivergent"
            placeholderTextColor={Colors.textSubtle}
            style={styles.tagInput}
            value={hashtags}
            onChangeText={setHashtags}
            autoCapitalize="none"
          />

          {!isCloudinaryConfigured() ? (
            <Text style={styles.note}>
              Note: Media uploads need Cloudinary credentials in your .env (EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET). Text posts work now.
            </Text>
          ) : null}
          {uploading ? <Text style={styles.note}>Uploading media…</Text> : null}
          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  title: { ...Type.h3, color: Colors.text },
  shareBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill, minHeight: 36, justifyContent: "center" },
  shareTxt: { ...Type.captionMed, color: Colors.inverse },
  caption: { ...Type.bodyLarge, color: Colors.text, minHeight: 100, textAlignVertical: "top" },
  mediaWrap: { marginTop: Spacing.md, position: "relative" },
  mediaImg: { width: "100%", aspectRatio: 1, borderRadius: Radius.md, backgroundColor: Colors.bgTint },
  mediaClear: { position: "absolute", top: 8, right: 8, backgroundColor: Colors.bg, borderRadius: 14 },
  attachRow: { flexDirection: "row", gap: Spacing.md, marginTop: Spacing.lg },
  attachBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: Spacing.md, paddingVertical: 10, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgSoft, minHeight: 44 },
  attachTxt: { ...Type.captionMed, color: Colors.text },
  label: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.lg, marginBottom: 6 },
  tagInput: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md },
  note: { ...Type.caption, color: Colors.textMuted, marginTop: Spacing.md, padding: Spacing.sm, backgroundColor: Colors.bgSoft, borderRadius: Radius.sm },
  err: { ...Type.caption, color: Colors.error, marginTop: Spacing.sm },
});
