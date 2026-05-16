import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ComingSoon } from "./events";
import { Colors, Spacing, Type } from "@/src/theme";

export default function Marketplace() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="marketplace-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Marketplace</Text>
      </View>
      <ComingSoon
        icon="storefront-outline"
        title="Storefronts coming soon"
        body="Open your own shop, list products, and accept payments via your own PayPal. We never sit between you and your customers."
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Type.h1, color: Colors.text },
});
