import { Linking, Platform } from "react-native";
import * as Application from "expo-application";
import VersionCheck from "react-native-version-check";

export const IOS_STORE_URL_NATIVE = `itms-apps://apps.apple.com/app/id6743677433`;
export const IOS_STORE_URL = `https://apps.apple.com/lk/app/fitness-guru-lk/id6743677433`;
export const ANDROID_STORE_URL = `https://play.google.com/store/apps/details?id=com.fitnessguru.mobile`;


export interface VersionCheckResult {
  updateRequired: boolean;
  currentVersion: string;
  latestVersion: string;
  storeUrl: string;
}

export async function openStoreLink(storeUrl?: string): Promise<void> {
  if (Platform.OS === "ios") {
    try {
      await Linking.openURL(IOS_STORE_URL_NATIVE);
      return;
    } catch (err) {
      console.warn("App Store app unavailable, falling back to web URL:", err);
    }
    await Linking.openURL(storeUrl || IOS_STORE_URL);
    return;
  }


  await Linking.openURL(storeUrl || ANDROID_STORE_URL);
}

export function compareVersions(v1: string, v2: string): number {
  const parse = (v: string) =>
    (v || "")
      .replace(/[^0-9.]/g, "")
      .split(".")
      .map((part) => parseInt(part, 10) || 0);


  const parts1 = parse(v1);
  const parts2 = parse(v2);
  const maxLength = Math.max(parts1.length, parts2.length);


  for (let i = 0; i < maxLength; i++) {
    const p1 = parts1[i] ?? 0;
    const p2 = parts2[i] ?? 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
}


async function fetchIosLatestVersion(): Promise<string | null> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/lookup?id=6743677433&date=${Date.now()}`
    );
    if (res.ok) {
      const data = await res.json();
      if (data.resultCount > 0 && data.results?.[0]?.version) {
        return data.results[0].version;
      }
    }
  } catch (err) {
    console.warn("Failed to fetch iOS store version by ID:", err);
  }

  try {
    const res = await fetch(
      `https://itunes.apple.com/lookup?bundlecom.fitnessguru.mobileID}&date=${Date.now()}`
    );
    if (res.ok) {
      const data = await res.json();
      if (data.resultCount > 0 && data.results?.[0]?.version) {
        return data.results[0].version;
      }
    }
  } catch (err) {
    console.warn("Failed to fetch iOS store version by bundle ID:", err);
  }


  return null;
}


export async function checkAppVersion(options?: {
  mockLatestVersion?: string;
  forceMock?: boolean;
}): Promise<VersionCheckResult> {
  const currentVersion =
    Application.nativeApplicationVersion ||
    VersionCheck.getCurrentVersion() ||
    "1.0.6";

  let latestVersion = currentVersion;
  const storeUrl = Platform.OS === "ios" ? IOS_STORE_URL : ANDROID_STORE_URL;


  if (options?.forceMock && options.mockLatestVersion) {
    latestVersion = options.mockLatestVersion;
  } else {
    try {
      if (Platform.OS === "ios") {
        const liveVersion = await fetchIosLatestVersion();
        if (liveVersion) {
          latestVersion = liveVersion;
        }
      } else {
        const liveStoreVersion = await VersionCheck.getLatestVersion({
          packageName: "com.fitnessguru.mobile",
          ignoreRange: true,
        });


        if (liveStoreVersion) {
          latestVersion = liveStoreVersion;
        }
      }
    } catch (error) {
      console.warn("Failed to fetch live store version:", error);
      latestVersion = currentVersion;
    }

    if (options?.mockLatestVersion && latestVersion === currentVersion) {
      latestVersion = options.mockLatestVersion;
    }
  }


  let updateRequired = false;
  try {
    const updateCheck = await VersionCheck.needUpdate({
      currentVersion,
      latestVersion,
    });
    updateRequired = updateCheck ? updateCheck.isNeeded : false;
  } catch (error) {
    console.warn("Error comparing versions via VersionCheck:", error);
    updateRequired = compareVersions(latestVersion, currentVersion) > 0;
  }

  if (!updateRequired && compareVersions(latestVersion, currentVersion) > 0) {
    updateRequired = true;
  }


  return {
    updateRequired,
    currentVersion,
    latestVersion,
    storeUrl,
  };
}



