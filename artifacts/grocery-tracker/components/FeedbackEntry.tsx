import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { boldTheme as D } from "@/constants/colors";

/** Obvious tester feedback entry, shown to guests and signed-in users. */
export function FeedbackEntry() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/feedback")}
      accessibilityRole="button"
      accessibilityLabel="Send feedback about this test version"
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.9 : 1 }]}
    >
      <Feather name="message-square" size={18} color={D.greenMid} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Testing Goalcery? Send feedback</Text>
        <Text style={styles.body}>
          Tell us what worked or broke. It takes under a minute.
        </Text>
      </View>
      <Feather name="chevron-right" size={18} color={D.inkMid} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.creamBorder,
    backgroundColor: "#FFFFFF",
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 13, color: D.inkBlack },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: D.inkMid,
    marginTop: 2,
  },
});
