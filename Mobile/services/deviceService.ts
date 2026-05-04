import { API_URL, endpoints } from "@/constants/api";

export type Device = {
  id: number;
  name: string;
  type: "light" | "fan" | "door" | "sensor";
  room: string;
  status: boolean;
  value: number;
  gpio_pin?: number;
};

const HEADERS = {
  "Content-Type": "application/json",
  "ngrok-skip-browser-warning": "true",
};

export async function getDevices(): Promise<Device[]> {
  const res = await fetch(`${API_URL}${endpoints.devices}`, { headers: HEADERS });
  return res.json();
}

export async function toggleDevice(id: number, status: boolean): Promise<Device> {
  const res = await fetch(`${API_URL}${endpoints.device(id)}`, {
    method: "PATCH",
    headers: HEADERS,
    body: JSON.stringify({ status }),
  });
  return res.json();
}

export async function createDevice(data: Omit<Device, "id">): Promise<Device> {
  const res = await fetch(`${API_URL}${endpoints.devices}`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(data),
  });
  return res.json();
}