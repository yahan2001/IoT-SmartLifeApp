import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { getDevices, toggleDevice, Device } from "@/services/deviceService";

const ROOM_LABELS: Record<string, string> = {
  living_room: "Phòng khách",
  bedroom: "Phòng ngủ",
  kitchen: "Nhà bếp",
  bathroom: "Phòng tắm",
};

const TYPE_ICONS: Record<string, string> = {
  light: "💡",
  fan: "🌀",
  door: "🚪",
  sensor: "🌡️",
};

export default function Dashboard() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDevices = async () => {
    try {
      const data = await getDevices();
      setDevices(data);
    } catch (e) {
      console.error("Lỗi lấy thiết bị:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDevices();
    const interval = setInterval(fetchDevices, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleToggle = async (device: Device) => {
    try {
      const updated = await toggleDevice(device.id, !device.status);
      setDevices((prev) =>
        prev.map((d) => (d.id === updated.id ? updated : d))
      );
    } catch (e) {
      console.error("Lỗi bật/tắt thiết bị:", e);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Đang tải thiết bị...</Text>
      </View>
    );
  }

  const activeCount = devices.filter((d) => d.status).length;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => {
          setRefreshing(true);
          fetchDevices();
        }} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.greeting}>Xin chào 👋</Text>
        <Text style={styles.title}>Smart House</Text>
        <View style={styles.statBox}>
          <Text style={styles.statText}>
            {activeCount}/{devices.length} thiết bị đang bật
          </Text>
        </View>
      </View>

      {/* Danh sách thiết bị */}
      <Text style={styles.sectionTitle}>Thiết bị</Text>

      {devices.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Chưa có thiết bị nào</Text>
          <Text style={styles.emptySubText}>
            Thêm thiết bị từ màn hình Cài đặt
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {devices.map((device) => (
            <TouchableOpacity
              key={device.id}
              style={[styles.card, device.status && styles.cardActive]}
              onPress={() => handleToggle(device)}
            >
              <Text style={styles.icon}>
                {TYPE_ICONS[device.type] ?? "📦"}
              </Text>
              <Text style={[styles.deviceName, device.status && styles.textActive]}>
                {device.name}
              </Text>
              <Text style={styles.roomLabel}>
                {ROOM_LABELS[device.room] ?? device.room}
              </Text>
              <View style={[styles.badge, device.status && styles.badgeActive]}>
                <Text style={[styles.badgeText, device.status && styles.badgeTextActive]}>
                  {device.status ? "Bật" : "Tắt"}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#666", fontSize: 16 },
  header: {
    backgroundColor: "#4F46E5",
    padding: 24,
    paddingTop: 60,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  greeting: { color: "#C7D2FE", fontSize: 14 },
  title: { color: "#fff", fontSize: 28, fontWeight: "bold", marginTop: 4 },
  statBox: {
    marginTop: 16,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    padding: 12,
  },
  statText: { color: "#fff", fontSize: 14 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    margin: 16,
    color: "#1F2937",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    gap: 12,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    width: "47%",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardActive: { backgroundColor: "#EEF2FF" },
  icon: { fontSize: 32, marginBottom: 8 },
  deviceName: { fontSize: 15, fontWeight: "600", color: "#1F2937" },
  textActive: { color: "#4F46E5" },
  roomLabel: { fontSize: 12, color: "#9CA3AF", marginTop: 2 },
  badge: {
    marginTop: 10,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignSelf: "flex-start",
  },
  badgeActive: { backgroundColor: "#4F46E5" },
  badgeText: { fontSize: 12, color: "#6B7280" },
  badgeTextActive: { color: "#fff" },
  empty: { alignItems: "center", marginTop: 60 },
  emptyText: { fontSize: 16, color: "#6B7280", fontWeight: "600" },
  emptySubText: { fontSize: 13, color: "#9CA3AF", marginTop: 6 },
});