
export const API_URL = "http://127.0.0.1:8000";

export const endpoints = {
  devices: "/api/devices",
  device: (id: number) => `/api/devices/${id}`,
  sensors: "/api/sensors",
  sensorLatest: (id: number) => `/api/sensors/${id}/latest`,
  sensorHistory: (id: number) => `/api/sensors/${id}/history`,
};