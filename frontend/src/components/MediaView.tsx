import React from "react";
import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { Colors } from "@/src/theme";

// Derive a Cloudinary video thumbnail from a Cloudinary mp4 URL.
// e.g. .../video/upload/v1/abc.mp4  ->  .../video/upload/so_auto/v1/abc.jpg
export function cloudinaryVideoThumb(url: string): string {
  if (!url) return url;
  try {
    if (!url.includes("/video/upload/")) return url;
    const thumb = url
      .replace("/video/upload/", "/video/upload/so_auto/")
      .replace(/\.(mp4|mov|webm|m4v)$/i, ".jpg");
    return thumb;
  } catch {
    return url;
  }
}

type Props = {
  uri: string;
  type?: "image" | "video";
  style?: StyleProp<ViewStyle>;
  resizeMode?: "cover" | "contain";
  // For video: should we autoplay muted + loop? (used in feed)
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  // For thumbnails in grids — show a still image instead of a player
  thumbnailOnly?: boolean;
};

export function MediaView({
  uri,
  type,
  style,
  resizeMode = "cover",
  autoplay = true,
  muted = true,
  loop = true,
  thumbnailOnly = false,
}: Props) {
  // Heuristic: if type is undefined, sniff from URL extension or cloudinary path
  const detectedType =
    type ||
    (/\.(mp4|mov|webm|m4v)(\?|$)/i.test(uri) || /\/video\/upload\//i.test(uri)
      ? "video"
      : "image");

  if (detectedType === "video" && thumbnailOnly) {
    return (
      <Image
        source={{ uri: cloudinaryVideoThumb(uri) }}
        style={[styles.fill, style]}
        resizeMode={resizeMode}
      />
    );
  }

  if (detectedType === "video") {
    return <VideoPlayerView uri={uri} style={style} autoplay={autoplay} muted={muted} loop={loop} resizeMode={resizeMode} />;
  }

  return <Image source={{ uri }} style={[styles.fill, style]} resizeMode={resizeMode} />;
}

function VideoPlayerView({
  uri,
  style,
  autoplay,
  muted,
  loop,
  resizeMode,
}: {
  uri: string;
  style?: StyleProp<ViewStyle>;
  autoplay: boolean;
  muted: boolean;
  loop: boolean;
  resizeMode: "cover" | "contain";
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = loop;
    p.muted = muted;
    if (autoplay) p.play();
  });

  return (
    <View style={[styles.fill, style, { backgroundColor: Colors.bgTint, overflow: "hidden" }]}>
      <VideoView
        style={StyleSheet.absoluteFill}
        player={player}
        contentFit={resizeMode === "cover" ? "cover" : "contain"}
        nativeControls={false}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%", backgroundColor: Colors.bgTint },
});
