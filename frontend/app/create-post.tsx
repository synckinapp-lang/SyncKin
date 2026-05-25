import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api, isCloudinaryConfigured, uploadToCloudinary } from "@/src/api";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";
import { MediaView } from "@/src/components/MediaView";

export default function CreatePost() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const toast = useToast();
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [media, setMedia] = useState<{ uri: string; type: "image" | "video" } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Auto-open video picker if launched as "Video" from the create sheet
  useEffect(() => {
    if (params?.kind === "video" && !media) {
      pick("video");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.kind]);

  const pick = async (kind: "image" | "video") => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      toast(
        "info",
        perm.canAskAgain
          ? "We need photo access to attach media."
          : "Please enable photo access in your device Settings.",
      );
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === "video" ? ["videos"] : ["images"],
      quality: 0.8,
      videoMaxDuration: 60,
    });
    if (!r.canceled && r.assets[0]?.uri) {
      setMedia({ uri: r.assets[0].uri, type: kind });
    }
  };

  const submit = async () => {
    if (submitting) return;
    setErr(null);
    if (!caption.trim() && !media) {
      setErr("Add a caption or media to post.");
      toast("error", "Add a caption or media to post.");
      return;
    }
    setSubmitting(true);
    try {
      let media_url: string | null = null;
      if (media) {
        if (!isCloudinaryConfigured()) {
          throw new Error("Media uploads aren't enabled yet. Text posts work now.");
        }
        setUploading(true);
        setUploadPct(0);
        media_url = await uploadToCloudinary(media.uri, media.type, (p) => setUploadPct(p));
        setUploading(false);
        if (!media_url) throw new Error("Upload didn't return a URL. Try again.");
        toast("success", `${media.type === "video" ? "Video" : "Photo"} uploaded`);
      }
      const tags = hashtags
        .split(/[\s,]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
      await api("/posts", {
        method: "POST",
        body: { type: media ? media.type : "text", caption: caption.trim(), hashtags: tags, media_url },
      });
      toast("success", "Posted to your feed");
      router.replace("/(tabs)");
    } catch (e: any) {
      const msg = e.message || "Could not create post";
      setErr(msg);
      toast("error", msg);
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
        <ScrollView contentContainerStyle={{ padding: Spacing.lg }} keyboardShouldPersistTaps="handled">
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
              <View style={styles.mediaPreview}>
                <MediaView
                  uri={media.uri}
                  type={media.type}
                  style={StyleSheet.absoluteFill}
                  autoplay
                  muted
                  loop
                />
              </View>
              <Pressable onPress={() => setMedia(null)} style={styles.mediaClear} hitSlop={6}>
                <Ionicons name="close-circle" size={28} color={Colors.text} />
              </Pressable>
              {media.type === "video" ? (
                <View style={styles.videoBadge}>
                  <Ionicons name="videocam" size={12} color={Colors.inverse} />
                  <Text style={styles.videoBadgeTxt}>Video</Text>
                </View>
              ) : null}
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

          {uploading ? (
            <View style={styles.progressBox}>
              <ActivityIndicator color={Colors.primary} />
              <Text style={styles.note}>Uploading {media?.type}… {uploadPct > 0 ? `${uploadPct}%` : ""}</Text>
            </View>
          ) : null}
          {!isCloudinaryConfigured() ? (
            <Text style={styles.note}>
              Note: Media uploads need Cloudinary credentials in your .env. Text posts work now.
            </Text>
          ) : null}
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
  mediaPreview: { width: "100%", aspectRatio: 1, borderRadius: Radius.md, backgroundColor: Colors.bgTint, overflow: "hidden" },
  mediaClear: { position: "absolute", top: 8, right: 8, backgroundColor: Colors.bg, borderRadius: 14 },
  videoBadge: { position: "absolute", left: 8, top: 8, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: Radius.pill },
  videoBadgeTxt: { ...Type.label, fontSize: 11, color: Colors.inverse },
  attachRow: { flexDirection: "row", gap: Spacing.md, marginTop: Spacing.lg },
  attachBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: Spacing.md, paddingVertical: 10, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgSoft, minHeight: 44 },
  attachTxt: { ...Type.captionMed, color: Colors.text },
  label: { ...Type.label, color: Colors.textMuted, marginTop: Spacing.lg, marginBottom: 6 },
  tagInput: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md },
  progressBox: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginTop: Spacing.md, padding: Spacing.md, backgroundColor: Colors.primarySoft, borderRadius: Radius.md },
  note: { ...Type.caption, color: Colors.textMuted, marginTop: Spacing.md, padding: Spacing.sm, backgroundColor: Colors.bgSoft, borderRadius: Radius.sm },
  err: { ...Type.caption, color: Colors.error, marginTop: Spacing.sm },
});
