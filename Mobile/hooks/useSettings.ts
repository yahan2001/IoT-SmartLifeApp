import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface Settings {
  voiceButtonVisible: boolean;
}

const DEFAULT: Settings = {
  voiceButtonVisible: true,
};

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem("@smarthome_settings");
        if (saved) setSettings({ ...DEFAULT, ...JSON.parse(saved) });
      } catch {}
    })();
  }, []);

  const updateSetting = async (partial: Partial<Settings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    await AsyncStorage.setItem("@smarthome_settings", JSON.stringify(updated));
  };

  return { ...settings, updateSetting };
}