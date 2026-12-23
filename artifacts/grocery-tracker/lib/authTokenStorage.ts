import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const AUTH_TOKEN_KEY = "auth_session_token";

/**
 * Native keeps the session token in SecureStore. Web has no SecureStore,
 * so the browser build falls back to localStorage; without this, login
 * appears to succeed but every authenticated API call goes out with no
 * token and the session is lost on reload.
 */
function webStorage(): Storage | null {
  if (Platform.OS !== "web") return null;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export async function getAuthToken(): Promise<string | null> {
  const storage = webStorage();
  if (storage) {
    try {
      return storage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setAuthToken(token: string): Promise<void> {
  const storage = webStorage();
  if (storage) {
    try {
      storage.setItem(AUTH_TOKEN_KEY, token);
    } catch {}
    return;
  }
  try {
    await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
  } catch {}
}

export async function deleteAuthToken(): Promise<void> {
  const storage = webStorage();
  if (storage) {
    try {
      storage.removeItem(AUTH_TOKEN_KEY);
    } catch {}
    return;
  }
  try {
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  } catch {}
}
