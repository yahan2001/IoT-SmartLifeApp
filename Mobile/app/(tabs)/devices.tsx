import React, { useState, useEffect, useCallback, useRef } from "react";
import Slider from "@react-native-community/slider";

import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Animated,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

// ─── Config ───────────────────────────────────────────────────────────────────
const API_BASE = "http://192.168.3.219:8000/api";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Device {
  id: number;
  name: string;
  type: string;       // "light" | "fan" | "ac" | "tv" | "socket" | "curtain"
  room: string;
  status: boolean;
  value: number;      // 0-100 cho dimmer/fan speed, 16-30 cho AC temp
  gpio_pin: number | null;
}

// ─── Device type config ───────────────────────────────────────────────────────
const DEVICE_CONFIG: Record<string, {
  icon: keyof typeof Ionicons.glyphMap;
  iconOn: keyof typeof Ionicons.glyphMap;
  color: string;
  hasSlider: boolean;
  sliderMin: number;
  sliderMax: number;
  sliderUnit: string;
  sliderLabel: string;
}> = {
  light:   { icon: "bulb-outline",        iconOn: "bulb",           color: "#F9AB00", hasSlider: true,  sliderMin: 1,  sliderMax: 100, sliderUnit: "%",  sliderLabel: "Độ sáng" },
  fan:     { icon: "options-outline",     iconOn: "options",        color: "#1A73E8", hasSlider: true,  sliderMin: 1,  sliderMax: 100, sliderUnit: "%",  sliderLabel: "Tốc độ" },
  ac:      { icon: "snow-outline",        iconOn: "snow",           color: "#00BCD4", hasSlider: true,  sliderMin: 16, sliderMax: 30,  sliderUnit: "°C", sliderLabel: "Nhiệt độ" },
  tv:      { icon: "tv-outline",          iconOn: "tv",             color: "#9C27B0", hasSlider: false, sliderMin: 0,  sliderMax: 100, sliderUnit: "",   sliderLabel: "" },
  socket:  { icon: "flash-outline",       iconOn: "flash",          color: "#FF5722", hasSlider: false, sliderMin: 0,  sliderMax: 100, sliderUnit: "",   sliderLabel: "" },
  curtain: { icon: "layers-outline",      iconOn: "layers",         color: "#795548", hasSlider: true,  sliderMin: 0,  sliderMax: 100, sliderUnit: "%",  sliderLabel: "Độ mở" },
  default: { icon: "hardware-chip-outline", iconOn: "hardware-chip", color: "#607D8B", hasSlider: false, sliderMin: 0, sliderMax: 100, sliderUnit: "",   sliderLabel: "" },
};

const getConfig = (type: string) => DEVICE_CONFIG[type] ?? DEVICE_CONFIG.default;

// ─── Animated toggle card ─────────────────────────────────────────────────────
function DeviceCard({
  device,
  onToggle,
  onValueChange,
}: {
  device: Device;
  onToggle: (id: number, status: boolean) => Promise<void>;
  onValueChange: (id: number, value: number) => Promise<void>;
}) {
  const cfg = getConfig(device.type);
  const glowAnim = useRef(new Animated.Value(device.status ? 1 : 0)).current;
  const [localValue, setLocalValue] = useState(device.value);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    Animated.timing(glowAnim, {
      toValue: device.status ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [device.status]);

  const handleToggle = async () => {
    setToggling(true);
    await onToggle(device.id, !device.status);
    setToggling(false);
  };

  const cardBg = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#ffffff", cfg.color + "12"],
  });

  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#F0F0F0", cfg.color + "60"],
  });

  return (
    <Animated.View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
      {/* Header row */}
      <View style={styles.cardHeader}>
        {/* Icon */}
        <View style={[styles.deviceIcon, { backgroundColor: device.status ? cfg.color + "20" : "#F5F5F5" }]}>
          <Ionicons
            name={device.status ? cfg.iconOn : cfg.icon}
            size={22}
            color={device.status ? cfg.color : "#BDBDBD"}
          />
        </View>

        {/* Name + room */}
        <View style={styles.deviceMeta}>
          <Text style={styles.deviceName} numberOfLines={1}>{device.name}</Text>
          <Text style={styles.deviceRoom}>{device.room}</Text>
        </View>

        {/* Toggle */}
        {toggling ? (
          <ActivityIndicator size="small" color={cfg.color} />
        ) : (
          <Switch
            value={device.status}
            onValueChange={handleToggle}
            trackColor={{ false: "#E0E0E0", true: cfg.color }}
            thumbColor="#fff"
            ios_backgroundColor="#E0E0E0"
          />
        )}
      </View>

      {/* Slider (chỉ hiện khi bật và có slider) */}
      {device.status && cfg.hasSlider && (
        <View style={styles.sliderSection}>
          <View style={styles.sliderLabelRow}>
            <Text style={styles.sliderLabel}>{cfg.sliderLabel}</Text>
            <Text style={[styles.sliderValue, { color: cfg.color }]}>
              {Math.round(localValue)}{cfg.sliderUnit}
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={cfg.sliderMin}
            maximumValue={cfg.sliderMax}
            value={localValue}
            minimumTrackTintColor={cfg.color}
            maximumTrackTintColor="#E0E0E0"
            thumbTintColor={cfg.color}
            step={1}
            onValueChange={setLocalValue}
            onSlidingComplete={(v) => onValueChange(device.id, v)}
          />
          {/* Điểm mốc min/max */}
          <View style={styles.sliderTicks}>
            <Text style={styles.sliderTick}>{cfg.sliderMin}{cfg.sliderUnit}</Text>
            <Text style={styles.sliderTick}>{cfg.sliderMax}{cfg.sliderUnit}</Text>
          </View>
        </View>
      )}

      {/* GPIO badge */}
      {device.gpio_pin !== null && (
        <View style={styles.gpioBadge}>
          <Text style={styles.gpioText}>GPIO {device.gpio_pin}</Text>
        </View>
      )}
    </Animated.View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function DevicesScreen() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string>("all");

  // Fetch danh sách thiết bị
  const fetchDevices = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/devices/`);
      if (!res.ok) throw new Error();
      const data: Device[] = await res.json();
      setDevices(data);
    } catch {
      if (!silent) Alert.alert("Lỗi", "Không thể tải danh sách thiết bị.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchDevices(); }, [fetchDevices]);

  // Bật/tắt thiết bị → PATCH /api/devices/{id}
  const handleToggle = async (id: number, status: boolean) => {
    // Optimistic update — cập nhật UI ngay, không chờ API
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
    try {
      const res = await fetch(`${API_BASE}/devices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
    } catch {
      // Rollback nếu API lỗi
      setDevices((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: !status } : d))
      );
      Alert.alert("Lỗi", "Không thể cập nhật thiết bị. Kiểm tra kết nối.");
    }
  };

  // Thay đổi giá trị (độ sáng, tốc độ...) → PATCH /api/devices/{id}
  const handleValueChange = async (id: number, value: number) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, value } : d))
    );
    try {
      await fetch(`${API_BASE}/devices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
    } catch {
      Alert.alert("Lỗi", "Không thể cập nhật giá trị.");
    }
  };

  // Tắt tất cả thiết bị trong phòng đang chọn
  const handleTurnOffAll = () => {
    const targets = filtered.filter((d) => d.status);
    if (targets.length === 0) return;
    Alert.alert(
      "Tắt tất cả",
      `Tắt ${targets.length} thiết bị đang bật?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Tắt hết",
          style: "destructive",
          onPress: () => targets.forEach((d) => handleToggle(d.id, false)),
        },
      ]
    );
  };

  // Danh sách phòng từ dữ liệu
  const rooms = ["all", ...new Set(devices.map((d) => d.room))];

  // Lọc theo phòng
  const filtered = selectedRoom === "all"
    ? devices
    : devices.filter((d) => d.room === selectedRoom);

  // Thống kê
  const activeCount = filtered.filter((d) => d.status).length;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1A73E8" />
        <Text style={styles.loadingText}>Đang tải thiết bị...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Thiết bị</Text>
          <Text style={styles.headerSub}>
            {activeCount}/{filtered.length} đang bật
          </Text>
        </View>
        {activeCount > 0 && (
          <TouchableOpacity style={styles.offAllBtn} onPress={handleTurnOffAll}>
            <Ionicons name="power-outline" size={16} color="#EA4335" />
            <Text style={styles.offAllText}>Tắt hết</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Room filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.roomFilter}
      >
        {rooms.map((room) => {
          const isActive = selectedRoom === room;
          const count = room === "all"
            ? devices.filter((d) => d.status).length
            : devices.filter((d) => d.room === room && d.status).length;
          return (
            <TouchableOpacity
              key={room}
              style={[styles.roomChip, isActive && styles.roomChipActive]}
              onPress={() => setSelectedRoom(room)}
            >
              <Text style={[styles.roomChipText, isActive && styles.roomChipTextActive]}>
                {room === "all" ? "Tất cả" : room}
              </Text>
              {count > 0 && (
                <View style={[styles.roomBadge, { backgroundColor: isActive ? "#fff" : "#1A73E8" }]}>
                  <Text style={[styles.roomBadgeText, { color: isActive ? "#1A73E8" : "#fff" }]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Device list */}
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchDevices(); }} />}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="hardware-chip-outline" size={64} color="#E0E0E0" />
            <Text style={styles.emptyText}>Không có thiết bị nào</Text>
          </View>
        ) : (
          filtered.map((device) => (
            <DeviceCard
              key={device.id}
              device={device}
              onToggle={handleToggle}
              onValueChange={handleValueChange}
            />
          ))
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
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  headerTitle: { fontSize: 26, fontWeight: "700", color: "#1A1A1A" },
  headerSub: { fontSize: 13, color: "#888", marginTop: 2 },
  offAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFEBEE",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  offAllText: { fontSize: 13, color: "#EA4335", fontWeight: "600" },

  // Room filter
  roomFilter: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    gap: 8,
    flexDirection: "row",
  },
  roomChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    marginRight: 6,
  },
  roomChipActive: { backgroundColor: "#1A73E8" },
  roomChipText: { fontSize: 13, color: "#555", fontWeight: "500" },
  roomChipTextActive: { color: "#fff" },
  roomBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  roomBadgeText: { fontSize: 10, fontWeight: "700" },

  // List
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  emptyState: { alignItems: "center", marginTop: 80, gap: 12 },
  emptyText: { color: "#999", fontSize: 15 },

  // Device card
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    backgroundColor: "#fff",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  deviceIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },
  deviceMeta: { flex: 1 },
  deviceName: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  deviceRoom: { fontSize: 12, color: "#999", marginTop: 1 },

  // Slider
  sliderSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F5F5F5",
  },
  sliderLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  sliderLabel: { fontSize: 12, color: "#888" },
  sliderValue: { fontSize: 13, fontWeight: "700" },
  slider: { width: "100%", height: 36 },
  sliderTicks: { flexDirection: "row", justifyContent: "space-between" },
  sliderTick: { fontSize: 10, color: "#ccc" },

  // GPIO badge
  gpioBadge: {
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: "#F5F5F5",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  gpioText: { fontSize: 10, color: "#999", fontFamily: "monospace" },
});