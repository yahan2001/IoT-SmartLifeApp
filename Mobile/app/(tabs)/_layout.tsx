// file cấu hình tab navigation
// định nghĩa các màn hình trong tab và các thuộc tính của chúng
import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: "#cda2e2" }}>
      <Tabs.Screen
        name="index"
        options={{ title: "Dashboard", tabBarIcon: () => null }}
      />
      <Tabs.Screen
        name="rooms"
        options={{ title: "Phòng", tabBarIcon: () => null }}
      />
      <Tabs.Screen
        name="sensors"
        options={{ title: "Cảm biến", tabBarIcon: () => null }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "Cài đặt", tabBarIcon: () => null }}
      />
    </Tabs>
  );
}