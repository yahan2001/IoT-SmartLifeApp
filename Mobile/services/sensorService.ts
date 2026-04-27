import { API_URL, endpoints } from "@/constants/api";

export type SensorData = {
  id: number;
  device_id: number;
  temperature?: number;
  humidity?: number;
  gas_level?: number;
  motion?: boolean;
  recorded_at: string;
};

export async function getLatestSensor(deviceId: number): Promise<SensorData> {
  const res = await fetch(`${API_URL}${endpoints.sensorLatest(deviceId)}`);
  return res.json();
}

export async function getSensorHistory(deviceId: number): Promise<SensorData[]> {
  const res = await fetch(`${API_URL}${endpoints.sensorHistory(deviceId)}`);
  return res.json();
}