import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SensorReading {
  id: number;
  sensor_id: number;
  sensor_name: string;
  sensor_type: string;
  value: number;
  unit: string;
  room_name: string;
  room_id: number;
  status: "normal" | "warning" | "critical" | "offline";
  last_updated: string; // ISO string từ backend
}

// ─── Config ───────────────────────────────────────────────────────────────────
const API_BASE = "http://192.168.3.219:8000/api"; // ← Đổi IP

// Auto-refresh mỗi 10 giây (giả lập realtime thay WebSocket)
const REFRESH_INTERVAL = 10_000;

// Map loại cảm biến → icon + màu + ngưỡng cảnh báo
const SENSOR_CONFIG: Record<
  string,
  { icon: keyof typeof Ionicons.glyphMap; color: string; min?: number; max?: number }
> = {
  temperature: { icon: "thermometer-outline", color: "#EA4335", min: 15, max: 35 },
  humidity:    { icon: "water-outline",        color: "#1A73E8", min: 30, max: 80 },
  motion:      { icon: "walk-outline",         color: "#FBBC04" },
  light:       { icon: "sunny-outline",        color: "#F9AB00", min: 0, max: 1000 },
  co2:         { icon: "cloud-outline",        color: "#34A853", min: 0, max: 2000 },
  smoke:       { icon: "flame-outline",        color: "#E37400" },
  door:        { icon: "lock-closed-outline",  color: "#9C27B0" },
  default:     { icon: "pulse-outline",        color: "#607D8B" },
};

const STATUS_CONFIG = {
  normal:   { color: "#34A853", bg: "#E8F5E9", label: "Bình thường" },
  warning:  { color: "#F9AB00", bg: "#FFF8E1", label: "Cảnh báo" },
  critical: { color: "#EA4335", bg: "#FFEBEE", label: "Nguy hiểm" },
  offline:  { color: "#9E9E9E", bg: "#F5F5F5", label: "Offline" },
};

// ─── Helper: định dạng thời gian cách đây bao lâu ────────────────────────────
function timeAgo(isoString: string): string {
  const diff = (Date.now() - new Date(isoString).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s trước`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m trước`;
  return `${Math.floor(diff / 3600)}h trước`;
}

// ─── Sub-component: Thanh giá trị cảm biến có animation ──────────────────────
function SensorValueBar({
  value,
  min = 0,
  max = 100,
  color,
}: {
  value: number;
  min?: number;
  max?: number;
  color: string;
}) {
  const animWidth = useRef(new Animated.Value(0)).current;
  const pct = Math.min(Math.max(((value - min) / (max - min)) * 100, 0), 100);

  useEffect(() => {
    Animated.timing(animWidth, {
      toValue: pct,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [pct]);

  return (
    <View style={barStyles.track}>
      <Animated.View
        style={[
          barStyles.fill,
          {
            backgroundColor: color,
            width: animWidth.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }),
          },
        ]}
      />
    </View>
  );
}
const barStyles = StyleSheet.create({
  track: { height: 4, backgroundColor: "#F0F0F0", borderRadius: 2, marginTop: 6 },
  fill: { height: 4, borderRadius: 2 },
});

// ─── Component chính ──────────────────────────────────────────────────────────
export default function SensorsScreen() {
  // TODO: Replace with actual device_id source (e.g., from context, props, or navigation params)
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  // Fetch dữ liệu cảm biến
  // Sửa hàm fetchReadings:
const fetchReadings = useCallback(async (silent = false) => {
  if (!silent) setLoading(true);
  try {
    // Bước 1: lấy danh sách devices
    const devRes = await fetch(`${API_BASE}/devices/`);
    if (!devRes.ok) throw new Error();
    const devices: { id: number }[] = await devRes.json();

    // Bước 2: fetch latest sensor cho từng device song song
    const results = await Promise.allSettled(
      devices.map((d) =>
        fetch(`${API_BASE}/sensors/${d.id}/latest`).then((r) =>
          r.ok ? r.json() : []
        )
      )
    );

    // Gộp tất cả readings lại
    const all: SensorReading[] = results.flatMap((r) =>
      r.status === "fulfilled" ? (Array.isArray(r.value) ? r.value : [r.value]) : []
    );

    setReadings(all);
  } catch {
    if (!silent) Alert.alert("Lỗi", "Không thể tải dữ liệu cảm biến.");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
}, []);

  // Tự động refresh theo interval
  useEffect(() => {
    fetchReadings();
    intervalRef.current = setInterval(() => fetchReadings(true), REFRESH_INTERVAL);
    return () => clearInterval(intervalRef.current);
  }, [fetchReadings]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchReadings();
  };

  // Lấy các loại cảm biến có trong dữ liệu
  const types = ["all", ...new Set(readings.map((r) => r.sensor_type))];

  // Lọc readings
  const filtered = readings.filter((r) => {
    const matchType = filterType === "all" || r.sensor_type === filterType;
    const matchStatus = filterStatus === "all" || r.status === filterStatus;
    return matchType && matchStatus;
  });

  // Thống kê nhanh
  const stats = {
    total: readings.length,
    warning: readings.filter((r) => r.status === "warning").length,
    critical: readings.filter((r) => r.status === "critical").length,
    offline: readings.filter((r) => r.status === "offline").length,
  };

  const getSensorConfig = (type: string) =>
    SENSOR_CONFIG[type] ?? SENSOR_CONFIG.default;

  // ─── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1A73E8" />
        <Text style={styles.loadingText}>Đang tải cảm biến...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Cảm biến</Text>
        <TouchableOpacity onPress={() => fetchReadings()} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={22} color="#1A73E8" />
        </TouchableOpacity>
      </View>

      {/* Thống kê nhanh */}
      <View style={styles.statsBar}>
        {[
          { label: "Tổng", value: stats.total, color: "#1A1A1A" },
          { label: "Cảnh báo", value: stats.warning, color: "#F9AB00" },
          { label: "Nguy hiểm", value: stats.critical, color: "#EA4335" },
          { label: "Offline", value: stats.offline, color: "#9E9E9E" },
        ].map(({ label, value, color }) => (
          <TouchableOpacity
            key={label}
            style={styles.statCard}
            onPress={() =>
              setFilterStatus(
                label === "Tổng" ? "all" :
                label === "Cảnh báo" ? "warning" :
                label === "Nguy hiểm" ? "critical" : "offline"
              )
            }
          >
            <Text style={[styles.statValue, { color }]}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Bộ lọc loại cảm biến */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.typeFilterRow}
      >
        {types.map((type) => {
          const cfg = getSensorConfig(type);
          const isActive = filterType === type;
          return (
            <TouchableOpacity
              key={type}
              style={[styles.typeChip, isActive && { backgroundColor: cfg.color + "20", borderColor: cfg.color }]}
              onPress={() => setFilterType(type)}
            >
              {type !== "all" && (
                <Ionicons name={cfg.icon} size={14} color={isActive ? cfg.color : "#666"} />
              )}
              <Text style={[styles.typeChipText, isActive && { color: cfg.color, fontWeight: "600" }]}>
                {type === "all" ? "Tất cả" : type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Danh sách cảm biến */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="pulse-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>Không có cảm biến nào</Text>
          </View>
        ) : (
          filtered.map((reading) => {
            const cfg = getSensorConfig(reading.sensor_type);
            const statusCfg = STATUS_CONFIG[reading.status] ?? STATUS_CONFIG.normal;
            const hasBar = cfg.min !== undefined && cfg.max !== undefined;
            const isBoolean = reading.sensor_type === "motion" || reading.sensor_type === "door" || reading.sensor_type === "smoke";

            return (
              <View key={reading.id} style={styles.sensorCard}>
                {/* Trái: Icon + tên */}
                <View style={[styles.sensorIcon, { backgroundColor: cfg.color + "18" }]}>
                  <Ionicons name={cfg.icon} size={22} color={cfg.color} />
                </View>

                <View style={styles.sensorInfo}>
                  <View style={styles.sensorTopRow}>
                    <Text style={styles.sensorName}>{reading.sensor_name}</Text>
                    <View style={[styles.statusPill, { backgroundColor: statusCfg.bg }]}>
                      <Text style={[styles.statusPillText, { color: statusCfg.color }]}>
                        {statusCfg.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.sensorRoom}>
                    <Ionicons name="location-outline" size={11} color="#999" /> {reading.room_name}
                  </Text>

                  {/* Giá trị */}
                  {isBoolean ? (
                    <Text style={[styles.sensorValue, { color: cfg.color }]}>
                      {reading.value === 1
                        ? reading.sensor_type === "door" ? "Đang mở" : "Phát hiện"
                        : reading.sensor_type === "door" ? "Đã đóng" : "Không có"}
                    </Text>
                  ) : (
                    <>
                      <Text style={styles.sensorValue}>
                        <Text style={{ color: cfg.color, fontWeight: "700" }}>{reading.value}</Text>
                        <Text style={{ color: "#888", fontSize: 13 }}> {reading.unit}</Text>
                      </Text>
                      {hasBar && (
                        <SensorValueBar
                          value={reading.value}
                          min={cfg.min}
                          max={cfg.max}
                          color={cfg.color}
                        />
                      )}
                    </>
                  )}

                  <Text style={styles.sensorTime}>{timeAgo(reading.last_updated)}</Text>
                </View>
              </View>
            );
          })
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
  refreshBtn: { padding: 4 },

  // Stats bar
  statsBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
    paddingVertical: 10,
  },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 10, color: "#888", marginTop: 2 },

  // Type filter
  typeFilterRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  typeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    backgroundColor: "#fff",
    marginRight: 6,
  },
  typeChipText: { fontSize: 12, color: "#666" },

  // List
  listContent: { padding: 16, paddingBottom: 40, gap: 10 },
  emptyState: { alignItems: "center", marginTop: 80, gap: 12 },
  emptyText: { color: "#999", fontSize: 15 },

  // Sensor card
  sensorCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    alignItems: "flex-start",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sensorIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  sensorInfo: { flex: 1, gap: 2 },
  sensorTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  sensorName: { fontSize: 14, fontWeight: "600", color: "#1A1A1A", flex: 1, marginRight: 8 },
  sensorRoom: { fontSize: 11, color: "#999", marginBottom: 4 },
  sensorValue: { fontSize: 18, fontWeight: "700", color: "#1A1A1A", marginTop: 4 },
  sensorTime: { fontSize: 10, color: "#bbb", marginTop: 6 },

  statusPill: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillText: { fontSize: 10, fontWeight: "600" },
});
