import Ionicons from "@expo/vector-icons/build/Ionicons";
import { Tabs } from "expo-router";
import VoiceButton from "@/components/VoiceButton";
import { useSettings } from "@/hooks/useSettings"; // đọc từ AsyncStorage



export default function TabLayout() {
   const { voiceButtonVisible } = useSettings();
  return (
    <>
    <Tabs screenOptions={{ tabBarActiveTintColor: "#cda2e2" }}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => (
            <Ionicons name="home-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="rooms"
        options={{
          title: "Phòng",
          tabBarIcon: ({ color }) => (
            <Ionicons name="grid-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="sensors"
        options={{
          title: "Cảm biến",
          tabBarIcon: ({ color }) => (
            <Ionicons name="pulse-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="devices"
        options={{
          title: "Thiết bị",
          tabBarIcon: ({ color }) => (
            <Ionicons name="hardware-chip-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Cài đặt",
          tabBarIcon: ({ color }) => (
            <Ionicons name="settings-outline" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
      <VoiceButton visible={voiceButtonVisible} />
      </>

  );
}