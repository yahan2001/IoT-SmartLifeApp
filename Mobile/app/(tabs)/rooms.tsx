import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Room {
  id: number;
  name: string;
  floor: number;
  icon: string;
  device_count: number;
  active_device_count: number;
  sensor_count: number;
}

// ─── Config ───────────────────────────────────────────────────────────────────
const API_BASE = "http://192.168.3.219:8000/api";// ← Đổi IP cho đúng

// Icon map cho từng loại phòng
const ROOM_ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  living: "tv-outline",
  bedroom: "bed-outline",
  kitchen: "restaurant-outline",
  bathroom: "water-outline",
  garage: "car-outline",
  garden: "leaf-outline",
  office: "desktop-outline",
  default: "home-outline",
};

// Màu card dựa theo tầng
const FLOOR_COLORS = ["#1A73E8", "#34A853", "#FBBC04", "#EA4335"];

// ─── Component ────────────────────────────────────────────────────────────────
export default function RoomsScreen() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);

  // Fetch danh sách phòng từ backend
  const fetchRooms = useCallback(async () => {
    try {
      const url = selectedFloor
        ? `${API_BASE}/rooms?floor=${selectedFloor}`
        : `${API_BASE}/rooms`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Lỗi kết nối API");
      const data: Room[] = await res.json();
      setRooms(data);
    } catch (err) {
      Alert.alert("Lỗi", "Không thể tải danh sách phòng. Kiểm tra lại kết nối.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedFloor]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchRooms();
  };

  // Lấy các tầng duy nhất từ dữ liệu
  const floors = [...new Set(rooms.map((r) => r.floor))].sort();

  // Lọc phòng theo tầng đang chọn
  const filteredRooms = selectedFloor
    ? rooms.filter((r) => r.floor === selectedFloor)
    : rooms;

  // Icon phòng
  const getRoomIcon = (iconKey: string): keyof typeof Ionicons.glyphMap => {
    const key = Object.keys(ROOM_ICON_MAP).find((k) =>
      iconKey?.toLowerCase().includes(k)
    );
    return ROOM_ICON_MAP[key ?? "default"];
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1A73E8" />
        <Text style={styles.loadingText}>Đang tải phòng...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Phòng</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push("/rooms/add")} // Tạo màn thêm phòng sau
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Bộ lọc theo tầng */}
      {floors.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.floorFilterContainer}
        >
          <TouchableOpacity
            style={[styles.floorChip, !selectedFloor && styles.floorChipActive]}
            onPress={() => setSelectedFloor(null)}
          >
            <Text style={[styles.floorChipText, !selectedFloor && styles.floorChipTextActive]}>
              Tất cả
            </Text>
          </TouchableOpacity>
          {floors.map((floor) => (
            <TouchableOpacity
              key={floor}
              style={[styles.floorChip, selectedFloor === floor && styles.floorChipActive]}
              onPress={() => setSelectedFloor(floor === selectedFloor ? null : floor)}
            >
              <Text style={[styles.floorChipText, selectedFloor === floor && styles.floorChipTextActive]}>
                Tầng {floor}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Danh sách phòng */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {filteredRooms.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="home-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>Chưa có phòng nào</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredRooms.map((room, idx) => {
              const accentColor = FLOOR_COLORS[(room.floor - 1) % FLOOR_COLORS.length];
              const isActive = room.active_device_count > 0;
              return (
                <TouchableOpacity
                  key={room.id}
                  style={[styles.card, { borderTopColor: accentColor }]}
                  activeOpacity={0.8}
                  onPress={() =>
                    router.push({ pathname: "/rooms/[id]", params: { id: room.id } })
                  }
                >
                  {/* Icon phòng */}
                  <View style={[styles.iconContainer, { backgroundColor: accentColor + "20" }]}>
                    <Ionicons name={getRoomIcon(room.icon)} size={28} color={accentColor} />
                  </View>

                  {/* Tên & tầng */}
                  <Text style={styles.roomName} numberOfLines={1}>{room.name}</Text>
                  <Text style={styles.roomFloor}>Tầng {room.floor}</Text>

                  {/* Trạng thái thiết bị */}
                  <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                      <Ionicons name="hardware-chip-outline" size={13} color="#666" />
                      <Text style={styles.statText}>{room.device_count} thiết bị</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Ionicons name="pulse-outline" size={13} color="#666" />
                      <Text style={styles.statText}>{room.sensor_count} cảm biến</Text>
                    </View>
                  </View>

                  {/* Badge trạng thái */}
                  <View style={[styles.statusBadge, { backgroundColor: isActive ? "#E8F5E9" : "#F5F5F5" }]}>
                    <View style={[styles.statusDot, { backgroundColor: isActive ? "#34A853" : "#ccc" }]} />
                    <Text style={[styles.statusText, { color: isActive ? "#1B5E20" : "#999" }]}>
                      {room.active_device_count > 0
                        ? `${room.active_device_count} đang bật`
                        : "Tất cả tắt"}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#666", fontSize: 14 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  headerTitle: { fontSize: 26, fontWeight: "700", color: "#1A1A1A" },
  addButton: {
    backgroundColor: "#1A73E8",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },

  // Floor filter chips
  floorFilterContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    flexDirection: "row",
    backgroundColor: "#fff",
  },
  floorChip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#F0F0F0",
    marginRight: 8,
  },
  floorChipActive: { backgroundColor: "#1A73E8" },
  floorChipText: { fontSize: 13, color: "#555", fontWeight: "500" },
  floorChipTextActive: { color: "#fff" },

  // List
  listContent: { padding: 16, paddingBottom: 40 },
  emptyState: { alignItems: "center", marginTop: 80, gap: 12 },
  emptyText: { color: "#999", fontSize: 15 },

  // Grid 2 cột
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  // Card phòng
  card: {
    width: "47.5%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderTopWidth: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  roomName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", marginBottom: 2 },
  roomFloor: { fontSize: 12, color: "#888", marginBottom: 10 },

  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginBottom: 10 },
  statItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  statText: { fontSize: 11, color: "#666" },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
    alignSelf: "flex-start",
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "500" },
});
