import Constants from "expo-constants";
import { Platform } from "react-native";

function resolverApiUrl() {
  // 1) Variável de ambiente (prioridade). Ex.: EXPO_PUBLIC_API_URL=http://192.168.0.10:3000
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env;

  // 2) Descobre o IP do PC pelo Expo (não funciona em tunnel)
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as any).expoGoConfig?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (!host.includes("exp.direct")) {
      return `http://${host}:3000`;
    }
  }

  // 3) Fallbacks
  return Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
}

export const API_URL = resolverApiUrl();
console.log("API_URL em uso:", API_URL);