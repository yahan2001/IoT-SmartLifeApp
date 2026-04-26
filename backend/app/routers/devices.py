from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models.device import Device
from pydantic import BaseModel

router = APIRouter()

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

# Cập nhật trạng thái thiết bị (bật/tắt)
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