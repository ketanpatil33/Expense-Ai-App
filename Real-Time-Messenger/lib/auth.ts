import AsyncStorage from "@react-native-async-storage/async-storage";

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function persistToken(token: string | null) {
  if (token) {
    await AsyncStorage.setItem("auth_token", token);
  } else {
    await AsyncStorage.removeItem("auth_token");
  }
  setAuthToken(token);
}

export async function loadPersistedToken(): Promise<string | null> {
  const token = await AsyncStorage.getItem("auth_token");
  setAuthToken(token);
  return token;
}
