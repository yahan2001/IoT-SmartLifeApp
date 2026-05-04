import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Animated, PanResponder, Dimensions, ScrollView,
  KeyboardAvoidingView, Platform, Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

if (Platform.OS !== "web") {
  var { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } = require("expo-speech-recognition");
}

const { width: SW, height: SH } = Dimensions.get("window");
const API_BASE = "http://192.168.1.22:8000/api";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
}

export default function VoiceButton({ visible = true }: { visible?: boolean }) {
  const pan = useRef(new Animated.ValueXY({ x: SW - 80, y: SH - 160 })).current;
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => { pan.extractOffset(); },
    })
  ).current;

  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Web Speech API ref
  const webRecognitionRef = useRef<any>(null);

  // Setup Web Speech API cho browser
 useEffect(() => {
  if (Platform.OS === "web") {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    console.log("SpeechRecognition available:", !!SpeechRecognition); // thêm log này
    
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "vi-VN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => { console.log("Started!"); setIsListening(true); };
    recognition.onend = () => { console.log("Ended!"); setIsListening(false); };
    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      console.log("Result:", text); // thêm log này
      setInputText(text);
      if (text) sendCommand(text);
    };
    recognition.onerror = (event: any) => {
      console.error("Speech error:", event.error);
      setIsListening(false);
    };

    webRecognitionRef.current = recognition;
    console.log("Recognition setup done:", webRecognitionRef.current); // thêm log này
  }
}, []);

  // Mobile speech events
  if (Platform.OS !== "web") {
    useSpeechRecognitionEvent("start", () => setIsListening(true));
    useSpeechRecognitionEvent("end", () => setIsListening(false));
    useSpeechRecognitionEvent("result", (event: any) => {
      const text = event.results[0]?.transcript ?? "";
      setInputText(text);
      if (event.isFinal && text) sendCommand(text);
    });
  }

  if (!visible) return null;

  const sendCommand = async (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { id: Date.now(), role: "user", text }]);
    setInputText("");
    setLoading(true);
    setChatOpen(true);
    try {
      const res = await fetch(`${API_BASE}/voice/command`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", text: data.natural_response ?? "Đã thực hiện lệnh." }]);
    } catch {
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", text: "Không thể kết nối server." }]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };
  if (Platform.OS !== "web") {
  useSpeechRecognitionEvent("start", () => setIsListening(true));
  useSpeechRecognitionEvent("end", () => setIsListening(false));
  useSpeechRecognitionEvent("error", (event: any) => {
    console.error("Speech error:", event);
    setIsListening(false);
    setMessages((prev) => [...prev, { 
      id: Date.now(), 
      role: "assistant", 
      text: "Không nhận được giọng nói. Thử lại!" 
    }]);
  });
  useSpeechRecognitionEvent("result", (event: any) => {
    const text = event.results[0]?.transcript ?? "";
    setInputText(text);
    if (event.isFinal && text) sendCommand(text);
  });
}

  const handleMicPress = () => {
    if (Platform.OS === "web") {
      // Dùng Web Speech API
      const recognition = webRecognitionRef.current;
      if (!recognition) {
        alert("Trình duyệt không hỗ trợ nhận giọng nói. Hãy dùng Chrome!");
        return;
      }
      if (isListening) {
        recognition.stop();
      } else {
        setInputText("");
        setChatOpen(true);
        recognition.start();
      }
    } else {
      // Dùng expo-speech-recognition trên mobile
      if (isListening) {
        ExpoSpeechRecognitionModule.stop();
      } else {
        setInputText("");
        setChatOpen(true);
        ExpoSpeechRecognitionModule.start({ lang: "vi-VN", interimResults: true });
      }
    }
  };

  return (
    <>
      <Animated.View style={[styles.fab, { transform: pan.getTranslateTransform() }]} {...panResponder.panHandlers}>
        <TouchableOpacity
          style={[styles.fabBtn, isListening && styles.fabBtnActive]}
          onPress={handleMicPress}
          onLongPress={() => setChatOpen(true)}
          activeOpacity={0.85}
        >
          <Ionicons name={isListening ? "mic" : "mic-outline"} size={26} color="#fff" />
        </TouchableOpacity>
      </Animated.View>

      <Modal visible={chatOpen} transparent animationType="slide" onRequestClose={() => setChatOpen(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[styles.chatCard, { height: SH * 0.65 }]}>
            <View style={styles.chatHeader}>
              <View style={styles.chatHeaderLeft}>
                <View style={styles.chatHeaderIcon}>
                  <Ionicons name="mic" size={16} color="#fff" />
                </View>
                <Text style={styles.chatHeaderTitle}>Smart Assistant</Text>
              </View>
              <TouchableOpacity onPress={() => setChatOpen(false)}>
                <Ionicons name="chevron-down" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView ref={scrollRef} style={styles.messageList} contentContainerStyle={styles.messageListContent}>
              {messages.length === 0 && (
                <View style={styles.emptyChat}>
                  <Ionicons name="chatbubble-outline" size={40} color="#ddd" />
                  <Text style={styles.emptyChatText}>Nói hoặc gõ lệnh để điều khiển thiết bị</Text>
                  <Text style={styles.emptyChatHint}>Ví dụ: "bật đèn phòng khách", "tắt quạt"</Text>
                </View>
              )}
              {messages.map((msg) => (
                <View key={msg.id} style={[styles.bubble, msg.role === "user" ? styles.bubbleUser : styles.bubbleBot]}>
                  {msg.role === "assistant" && (
                    <View style={styles.botAvatar}>
                      <Ionicons name="home" size={12} color="#fff" />
                    </View>
                  )}
                  <View style={[styles.bubbleInner, msg.role === "user" ? styles.bubbleInnerUser : styles.bubbleInnerBot]}>
                    <Text style={[styles.bubbleText, msg.role === "user" ? styles.bubbleTextUser : styles.bubbleTextBot]}>
                      {msg.text}
                    </Text>
                  </View>
                </View>
              ))}
              {loading && (
                <View style={[styles.bubble, styles.bubbleBot]}>
                  <View style={styles.botAvatar}><Ionicons name="home" size={12} color="#fff" /></View>
                  <View style={styles.typingIndicator}>
                    {[0, 1, 2].map((i) => <View key={i} style={styles.typingDot} />)}
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.inputRow}>
              <TouchableOpacity style={[styles.micBtn, isListening && styles.micBtnActive]} onPress={handleMicPress}>
                <Ionicons name={isListening ? "mic" : "mic-outline"} size={20} color={isListening ? "#fff" : "#1A73E8"} />
              </TouchableOpacity>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder={isListening ? "Đang nghe..." : "Nhập lệnh..."}
                placeholderTextColor={isListening ? "#1A73E8" : "#aaa"}
                onSubmitEditing={() => sendCommand(inputText)}
                returnKeyType="send"
              />
              <TouchableOpacity
                style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
                onPress={() => sendCommand(inputText)}
                disabled={!inputText.trim()}
              >
                <Ionicons name="send" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: { position: "absolute", zIndex: 999 },
  fabBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1A73E8", justifyContent: "center", alignItems: "center", shadowColor: "#1A73E8", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 8 },
  fabBtnActive: { backgroundColor: "#EA4335", shadowColor: "#EA4335" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.3)" },
  chatCard: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 20 },
  chatHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  chatHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  chatHeaderIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#1A73E8", justifyContent: "center", alignItems: "center" },
  chatHeaderTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  messageList: { flex: 1 },
  messageListContent: { padding: 16, gap: 12 },
  emptyChat: { alignItems: "center", marginTop: 40, gap: 8 },
  emptyChatText: { fontSize: 14, color: "#999", textAlign: "center" },
  emptyChatHint: { fontSize: 12, color: "#bbb", textAlign: "center" },
  bubble: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  bubbleUser: { justifyContent: "flex-end" },
  bubbleBot: { justifyContent: "flex-start" },
  botAvatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#1A73E8", justifyContent: "center", alignItems: "center", marginBottom: 2 },
  bubbleInner: { maxWidth: "75%", borderRadius: 16, padding: 12 },
  bubbleInnerUser: { backgroundColor: "#1A73E8", borderBottomRightRadius: 4 },
  bubbleInnerBot: { backgroundColor: "#F0F4FF", borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  bubbleTextUser: { color: "#fff" },
  bubbleTextBot: { color: "#1A1A1A" },
  typingIndicator: { flexDirection: "row", gap: 4, backgroundColor: "#F0F4FF", borderRadius: 16, borderBottomLeftRadius: 4, padding: 14, alignItems: "center" },
  typingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#1A73E8", opacity: 0.5 },
  inputRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: "#F0F0F0" },
  micBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EEF2FF", justifyContent: "center", alignItems: "center" },
  micBtnActive: { backgroundColor: "#EA4335" },
  input: { flex: 1, height: 40, backgroundColor: "#F8F9FA", borderRadius: 20, paddingHorizontal: 16, fontSize: 14, color: "#1A1A1A" },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#1A73E8", justifyContent: "center", alignItems: "center" },
  sendBtnDisabled: { backgroundColor: "#B0C4DE" },
});