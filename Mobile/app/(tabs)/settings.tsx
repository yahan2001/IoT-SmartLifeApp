import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Config ───────────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:8000/api"; // ← Đổi IP cho đúng
const DEFAULT_API = "http://192.168.1.100:8000";

// ─── Types ────────────────────────────────────────────────────────────────────
interface AppSettings {
  notificationsEnabled: boolean;
  criticalAlertsEnabled: boolean;
  autoRefreshInterval: number; // giây
  temperatureUnit: "C" | "F";
  darkMode: boolean;
  apiBase: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: true,
  criticalAlertsEnabled: true,
  autoRefreshInterval: 10,
  temperatureUnit: "C",
  darkMode: false,
  apiBase: DEFAULT_API,
};

// ─── Sub-component: Row cài đặt chung ────────────────────────────────────────
function SettingRow({
  icon,
  iconColor = "#555",
  label,
  sublabel,
  right,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  sublabel?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      style={rowStyles.row}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[rowStyles.iconWrap, { backgroundColor: iconColor + "18" }]}>
        <Ionicons name={icon} size={18} color={danger ? "#EA4335" : iconColor} />
      </View>
      <View style={rowStyles.labelWrap}>
        <Text style={[rowStyles.label, danger && { color: "#EA4335" }]}>{label}</Text>
        {sublabel ? <Text style={rowStyles.sublabel}>{sublabel}</Text> : null}
      </View>
      {right ?? (onPress && (
        <Ionicons name="chevron-forward" size={16} color="#ccc" />
      ))}
    </TouchableOpacity>
  );
}
const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: "#fff",
    gap: 12,
  },
  iconWrap: { width: 34, height: 34, borderRadius: 8, justifyContent: "center", alignItems: "center" },
  labelWrap: { flex: 1 },
  label: { fontSize: 14, color: "#1A1A1A", fontWeight: "500" },
  sublabel: { fontSize: 12, color: "#999", marginTop: 1 },
});

// ─── Sub-component: Section header ───────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sectionStyles.wrap}>
      <Text style={sectionStyles.title}>{title}</Text>
      <View style={sectionStyles.card}>{children}</View>
    </View>
  );
}
const sectionStyles = StyleSheet.create({
  wrap: { marginBottom: 20 },
  title: { fontSize: 12, fontWeight: "600", color: "#999", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6, paddingHorizontal: 16 },
  card: { borderRadius: 14, overflow: "hidden", backgroundColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
});

// ─── Component chính ──────────────────────────────────────────────────────────
export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiModalVisible, setApiModalVisible] = useState(false);
  const [tempApiBase, setTempApiBase] = useState("");
  const [serverStatus, setServerStatus] = useState<"idle" | "checking" | "ok" | "fail">("idle");

  // Đọc settings từ AsyncStorage khi vào màn
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem("@smarthome_settings");
        if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
      } catch {}
      setLoading(false);
    })();
  }, []);

  // Lưu settings mỗi khi thay đổi (debounced nhẹ)
  const saveSetting = useCallback(async (partial: Partial<AppSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    await AsyncStorage.setItem("@smarthome_settings", JSON.stringify(updated));
  }, [settings]);

  // Kiểm tra kết nối server
  const checkServer = async (url: string) => {
    setServerStatus("checking");
    try {
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) });
      setServerStatus(res.ok ? "ok" : "fail");
    } catch {
      setServerStatus("fail");
    }
  };

  // Lưu API URL
  const handleSaveApi = async () => {
    if (!tempApiBase.startsWith("http")) {
      Alert.alert("Lỗi", "URL phải bắt đầu bằng http:// hoặc https://");
      return;
    }
    await saveSetting({ apiBase: tempApiBase });
    setApiModalVisible(false);
    Alert.alert("Đã lưu", "Địa chỉ server đã được cập nhật.");
  };

  // Reset về mặc định
  const handleReset = () => {
    Alert.alert(
      "Đặt lại cài đặt",
      "Tất cả cài đặt sẽ trở về mặc định. Tiếp tục?",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đặt lại",
          style: "destructive",
          onPress: async () => {
            setSettings(DEFAULT_SETTINGS);
            await AsyncStorage.removeItem("@smarthome_settings");
            Alert.alert("Đã đặt lại", "Cài đặt đã trở về mặc định.");
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1A73E8" />
      </View>
    );
  }

  const statusColor = { idle: "#ccc", checking: "#F9AB00", ok: "#34A853", fail: "#EA4335" }[serverStatus];
  const statusLabel = { idle: "Chưa kiểm tra", checking: "Đang kiểm tra...", ok: "Đã kết nối", fail: "Không kết nối được" }[serverStatus];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Cài đặt</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>

        {/* ── Thông báo ────────────────────────────────────────────────── */}
        <Section title="Thông báo">
          <SettingRow
            icon="notifications-outline"
            iconColor="#1A73E8"
            label="Bật thông báo"
            sublabel="Nhận thông báo khi có sự kiện"
            right={
              <Switch
                value={settings.notificationsEnabled}
                onValueChange={(v) => saveSetting({ notificationsEnabled: v })}
                trackColor={{ true: "#1A73E8" }}
                thumbColor="#fff"
              />
            }
          />
          <View style={styles.divider} />
          <SettingRow
            icon="warning-outline"
            iconColor="#EA4335"
            label="Cảnh báo khẩn cấp"
            sublabel="Thông báo khi cảm biến nguy hiểm"
            right={
              <Switch
                value={settings.criticalAlertsEnabled}
                onValueChange={(v) => saveSetting({ criticalAlertsEnabled: v })}
                trackColor={{ true: "#EA4335" }}
                thumbColor="#fff"
                disabled={!settings.notificationsEnabled}
              />
            }
          />
        </Section>

        {/* ── Hiển thị ────────────────────────────────────────────────── */}
        <Section title="Hiển thị">
          <SettingRow
            icon="thermometer-outline"
            iconColor="#EA4335"
            label="Đơn vị nhiệt độ"
            sublabel={`Hiện tại: °${settings.temperatureUnit}`}
            onPress={() =>
              saveSetting({ temperatureUnit: settings.temperatureUnit === "C" ? "F" : "C" })
            }
            right={
              <View style={styles.unitToggle}>
                {(["C", "F"] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitBtn, settings.temperatureUnit === u && styles.unitBtnActive]}
                    onPress={() => saveSetting({ temperatureUnit: u })}
                  >
                    <Text style={[styles.unitBtnText, settings.temperatureUnit === u && styles.unitBtnTextActive]}>
                      °{u}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            }
          />
          <View style={styles.divider} />
          <SettingRow
            icon="refresh-outline"
            iconColor="#34A853"
            label="Tự động cập nhật"
            sublabel={`Mỗi ${settings.autoRefreshInterval} giây`}
            right={
              <View style={styles.intervalGroup}>
                {[5, 10, 30, 60].map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.intervalBtn, settings.autoRefreshInterval === s && styles.intervalBtnActive]}
                    onPress={() => saveSetting({ autoRefreshInterval: s })}
                  >
                    <Text style={[styles.intervalText, settings.autoRefreshInterval === s && styles.intervalTextActive]}>
                      {s}s
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            }
          />
        </Section>

        {/* ── Kết nối ─────────────────────────────────────────────────── */}
        <Section title="Kết nối">
          <SettingRow
            icon="server-outline"
            iconColor="#9C27B0"
            label="Địa chỉ server"
            sublabel={settings.apiBase}
            onPress={() => {
              setTempApiBase(settings.apiBase);
              setServerStatus("idle");
              setApiModalVisible(true);
            }}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="wifi-outline"
            iconColor="#1A73E8"
            label="Trạng thái kết nối"
            sublabel={statusLabel}
            onPress={() => checkServer(settings.apiBase)}
            right={
              serverStatus === "checking"
                ? <ActivityIndicator size="small" color="#F9AB00" />
                : <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            }
          />
        </Section>

        {/* ── Về ứng dụng ──────────────────────────────────────────────── */}
        <Section title="Về ứng dụng">
          <SettingRow icon="home-outline" iconColor="#607D8B" label="Smart House" sublabel="Phiên bản 1.0.0" />
          <View style={styles.divider} />
          <SettingRow icon="code-slash-outline" iconColor="#607D8B" label="ESP32 + FastAPI + Expo" sublabel="Hệ thống nhà thông minh" />
          <View style={styles.divider} />
          <SettingRow icon="document-text-outline" iconColor="#607D8B" label="API Docs" sublabel={`${settings.apiBase}/docs`} onPress={() => {/* Mở browser */}} />
        </Section>

        {/* ── Nguy hiểm ───────────────────────────────────────────────── */}
        <Section title="Vùng nguy hiểm">
          <SettingRow
            icon="refresh-circle-outline"
            iconColor="#EA4335"
            label="Đặt lại cài đặt"
            sublabel="Khôi phục về mặc định"
            onPress={handleReset}
            danger
          />
        </Section>

        <Text style={styles.buildInfo}>Smart House © 2025 · Expo SDK 51</Text>
      </ScrollView>

      {/* ── Modal chỉnh sửa API URL ─────────────────────────────────── */}
      <Modal visible={apiModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Địa chỉ FastAPI</Text>
              <TouchableOpacity onPress={() => setApiModalVisible(false)}>
                <Ionicons name="close" size={22} color="#666" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>URL server (bao gồm port)</Text>
            <TextInput
              style={styles.modalInput}
              value={tempApiBase}
              onChangeText={setTempApiBase}
              placeholder="http://192.168.1.x:8000"
              autoCapitalize="none"
              keyboardType="url"
              autoCorrect={false}
            />

            <Text style={styles.modalHint}>
              💡 Đảm bảo ESP32 và điện thoại cùng mạng WiFi
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnOutline]}
                onPress={() => checkServer(tempApiBase)}
              >
                {serverStatus === "checking"
                  ? <ActivityIndicator size="small" color="#1A73E8" />
                  : <Text style={{ color: "#1A73E8", fontWeight: "600" }}>Kiểm tra</Text>
                }
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleSaveApi}>
                <Text style={{ color: "#fff", fontWeight: "600" }}>Lưu</Text>
              </TouchableOpacity>
            </View>

            {serverStatus !== "idle" && (
              <View style={[styles.serverStatusBar, { backgroundColor: statusColor + "20" }]}>
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                <Text style={[styles.serverStatusText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },

  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  headerTitle: { fontSize: 26, fontWeight: "700", color: "#1A1A1A" },

  content: { padding: 16, paddingBottom: 48 },
  divider: { height: 1, backgroundColor: "#F5F5F5", marginLeft: 62 },

  // Unit toggle (°C / °F)
  unitToggle: { flexDirection: "row", gap: 4 },
  unitBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "#F0F0F0" },
  unitBtnActive: { backgroundColor: "#EA4335" },
  unitBtnText: { fontSize: 12, fontWeight: "600", color: "#666" },
  unitBtnTextActive: { color: "#fff" },

  // Interval group
  intervalGroup: { flexDirection: "row", gap: 4 },
  intervalBtn: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: "#F0F0F0" },
  intervalBtnActive: { backgroundColor: "#34A853" },
  intervalText: { fontSize: 11, fontWeight: "600", color: "#666" },
  intervalTextActive: { color: "#fff" },

  // Status dot
  statusDot: { width: 10, height: 10, borderRadius: 5 },

  buildInfo: { textAlign: "center", color: "#ccc", fontSize: 11, marginTop: 8 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#1A1A1A" },
  modalLabel: { fontSize: 12, color: "#999", fontWeight: "500", marginBottom: 8 },
  modalInput: {
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#1A1A1A",
    backgroundColor: "#FAFAFA",
    marginBottom: 10,
  },
  modalHint: { fontSize: 12, color: "#888", marginBottom: 20 },
  modalActions: { flexDirection: "row", gap: 10 },
  modalBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnOutline: { borderWidth: 1.5, borderColor: "#1A73E8" },
  modalBtnPrimary: { backgroundColor: "#1A73E8" },
  serverStatusBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  serverStatusText: { fontSize: 13, fontWeight: "500" },
});
