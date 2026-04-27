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

export async function getDevices(): Promise<Device[]> {
  const res = await fetch(`${API_URL}${endpoints.devices}`);
  return res.json();
}

export async function toggleDevice(id: number, status: boolean): Promise<Device> {
  const res = await fetch(`${API_URL}${endpoints.device(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return res.json();
}

export async function createDevice(data: Omit<Device, "id">): Promise<Device> {
  const res = await fetch(`${API_URL}${endpoints.devices}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}