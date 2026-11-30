import { Stack } from "expo-router";
import HeaderMenu from "../components/header-menu";

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerTitle: "",
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#F7F7FB" },
        headerRight: () => <HeaderMenu />,
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="registro" options={{ headerShown: false }} />
    </Stack>
  );
}