from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models.device import SensorData
from pydantic import BaseModel
from datetime import datetime
from fastapi import APIRouter, HTTPException

router = APIRouter()

class SensorDataCreate(BaseModel):
    device_id: int
    temperature: float | None = None
    humidity: float | None = None
    gas_level: float | None = None
    motion: bool | None = None

class SensorDataResponse(BaseModel):
    id: int
    device_id: int
    temperature: float | None
    humidity: float | None
    gas_level: float | None
    motion: bool | None
    recorded_at: datetime

    class Config:
        from_attributes = True

# ESP32 gửi dữ liệu cảm biến lên
@router.post("/", response_model=SensorDataResponse)
def create_sensor_data(data: SensorDataCreate, db: Session = Depends(get_db)):
    db_data = SensorData(**data.model_dump())
    db.add(db_data)
    db.commit()
    db.refresh(db_data)
    return db_data

# Lấy dữ liệu cảm biến mới nhất theo device
@router.get("/{device_id}/latest", response_model=SensorDataResponse)
def get_latest(device_id: int, db: Session = Depends(get_db)):
    data = db.query(SensorData)\
             .filter(SensorData.device_id == device_id)\
             .order_by(SensorData.recorded_at.desc())\
             .first()
    if not data:
        raise HTTPException(status_code=404, detail="No data found")
    return data

# Lấy lịch sử cảm biến
@router.get("/{device_id}/history", response_model=List[SensorDataResponse])
def get_history(device_id: int, limit: int = 50, db: Session = Depends(get_db)):
    return db.query(SensorData)\
             .filter(SensorData.device_id == device_id)\
             .order_by(SensorData.recorded_at.desc())\
             .limit(limit).all()