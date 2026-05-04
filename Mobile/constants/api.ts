export const API_URL = "http://192.168.1.22:8000";
export const NGROK_HEADER = { "ngrok-skip-browser-warning": "true" };

export const endpoints = {
  devices: "/api/devices",
  device: (id: number) => `/api/devices/${id}`,
  sensors: "/api/sensors",
  sensorLatest: (id: number) => `/api/sensors/${id}/latest`,
  sensorHistory: (id: number) => `/api/sensors/${id}/history`,
};