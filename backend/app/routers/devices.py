from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import requests
from ..database import get_db
from ..models.device import Device
from pydantic import BaseModel

router = APIRouter()

# ─── IP ESP32 ─────────────────────────────────────────────────────────────────
ESP32_IP = "192.168.1.30"
ESP32_URL = f"http://{ESP32_IP}/command"


# ─── Schemas ──────────────────────────────────────────────────────────────────
class DeviceCreate(BaseModel):
    name: str
    type: str
    room: str
    gpio_pin: int | None = None


class DeviceUpdate(BaseModel):
    status: bool | None = None
    value: float | None = None


class DeviceResponse(BaseModel):
    id: int
    name: str
    type: str
    room: str
    status: bool
    value: float
    gpio_pin: int | None

    class Config:
        from_attributes = True


# ─── Helper: gửi lệnh xuống ESP32 ────────────────────────────────────────────
def send_to_esp32(status: bool | None, value: float | None):
    """Gửi lệnh bật/tắt hoặc set value xuống ESP32. Không raise lỗi nếu ESP32 offline."""
    try:
        if status is not None:
            action = "turn_on" if status else "turn_off"
            requests.post(ESP32_URL, json={"action": action}, timeout=2)
        if value is not None:
            requests.post(ESP32_URL, json={"action": "set_value", "value": value}, timeout=2)
    except Exception as e:
        # ESP32 offline → vẫn lưu DB, chỉ log lỗi
        print(f"[ESP32] Không kết nối được: {e}")


# ─── Endpoints ────────────────────────────────────────────────────────────────

# Lấy danh sách tất cả thiết bị
@router.get("/", response_model=List[DeviceResponse])
def get_devices(db: Session = Depends(get_db)):
    return db.query(Device).all()


# Lấy 1 thiết bị theo id
@router.get("/{device_id}", response_model=DeviceResponse)
def get_device(device_id: int, db: Session = Depends(get_db)):
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    return device


# Thêm thiết bị mới
@router.post("/", response_model=DeviceResponse)
def create_device(device: DeviceCreate, db: Session = Depends(get_db)):
    db_device = Device(**device.model_dump())
    db.add(db_device)
    db.commit()
    db.refresh(db_device)
    return db_device


# Cập nhật trạng thái thiết bị → lưu DB + gửi ESP32
@router.patch("/{device_id}", response_model=DeviceResponse)
def update_device(device_id: int, update: DeviceUpdate, db: Session = Depends(get_db)):
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    if update.status is not None:
        device.status = update.status
    if update.value is not None:
        device.value = update.value

    db.commit()
    db.refresh(device)

    # Gửi lệnh xuống ESP32 sau khi lưu DB thành công
    send_to_esp32(update.status, update.value)

    return device


# Xóa thiết bị
@router.delete("/{device_id}")
def delete_device(device_id: int, db: Session = Depends(get_db)):
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    db.delete(device)
    db.commit()
    return {"message": "Device deleted"}