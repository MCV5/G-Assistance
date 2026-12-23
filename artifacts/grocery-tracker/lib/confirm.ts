import { Alert, Platform } from "react-native";

/**
 * Confirmation dialog that also works on web, where Alert.alert buttons
 * never render. Native keeps the existing Alert UI.
 */
export function confirmAction(options: {
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  const { title, message, confirmText, cancelText, destructive, onConfirm } =
    options;
  if (Platform.OS === "web") {
    const ok =
      typeof window !== "undefined" &&
      typeof window.confirm === "function"
        ? window.confirm(`${title}\n\n${message}`)
        : true;
    if (ok) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelText ?? "Cancel", style: "cancel" },
    {
      text: confirmText,
      style: destructive ? "destructive" : "default",
      onPress: onConfirm,
    },
  ]);
}
