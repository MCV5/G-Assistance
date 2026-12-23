import AsyncStorage from "@react-native-async-storage/async-storage";
import { getMyStore, putMyStore } from "@workspace/api-client-react";

import type {
  BehaviorMeta,
  PantryItem,
  ScanRecord,
  ShoppingListItem,
} from "./types";

const EMPTY_BEHAVIOR_META: BehaviorMeta = {
  cards: [],
  mutedFamilies: [],
};

export interface StoreSnapshot {
  pantry: PantryItem[];
  scans: ScanRecord[];
  shoppingList: ShoppingListItem[];
  behaviorMeta: BehaviorMeta;
}

export async function loadStore(): Promise<StoreSnapshot> {
  const data = await getMyStore();
  const rawMeta = (data as { behaviorMeta?: BehaviorMeta }).behaviorMeta;
  return {
    pantry: ((data.pantry ?? []) as unknown) as PantryItem[],
    scans: ((data.scans ?? []) as unknown) as ScanRecord[],
    shoppingList: ((data.shoppingList ?? []) as unknown) as ShoppingListItem[],
    behaviorMeta: rawMeta?.cards
      ? {
          cards: rawMeta.cards,
          mutedFamilies: rawMeta.mutedFamilies ?? [],
          generatedAt: rawMeta.generatedAt,
        }
      : EMPTY_BEHAVIOR_META,
  };
}

export async function saveStore(snapshot: StoreSnapshot): Promise<void> {
  await putMyStore({
    pantry: snapshot.pantry as unknown as Record<string, unknown>[],
    scans: snapshot.scans as unknown as Record<string, unknown>[],
    shoppingList: snapshot.shoppingList as unknown as Record<string, unknown>[],
    behaviorMeta: snapshot.behaviorMeta as unknown as Record<string, unknown>,
  });
}

// Guest mode keeps its snapshot only on this device/browser. It is never
// sent to the account store endpoints.
const GUEST_STORE_KEY = "@goalcery_guest_store_v1";

const EMPTY_SNAPSHOT: StoreSnapshot = {
  pantry: [],
  scans: [],
  shoppingList: [],
  behaviorMeta: EMPTY_BEHAVIOR_META,
};

export async function loadGuestStore(): Promise<StoreSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_STORE_KEY);
    if (!raw) return EMPTY_SNAPSHOT;
    const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
    return {
      pantry: Array.isArray(parsed.pantry) ? parsed.pantry : [],
      scans: Array.isArray(parsed.scans) ? parsed.scans : [],
      shoppingList: Array.isArray(parsed.shoppingList)
        ? parsed.shoppingList
        : [],
      behaviorMeta: parsed.behaviorMeta?.cards
        ? {
            cards: parsed.behaviorMeta.cards,
            mutedFamilies: parsed.behaviorMeta.mutedFamilies ?? [],
            generatedAt: parsed.behaviorMeta.generatedAt,
          }
        : EMPTY_BEHAVIOR_META,
    };
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

export async function saveGuestStore(
  snapshot: StoreSnapshot,
): Promise<void> {
  await AsyncStorage.setItem(GUEST_STORE_KEY, JSON.stringify(snapshot));
}

export async function clearGuestStore(): Promise<void> {
  await AsyncStorage.removeItem(GUEST_STORE_KEY);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
