from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime
from sqlalchemy.sql import func
from ..database import Base

class Device(Base):
    __tablename__ = "devices"
    id       = Column(Integer, primary_key=True, index=True)
    name     = Column(String, nullable=False)       # "Đèn phòng khách"
    type     = Column(String, nullable=False)       # "light" | "fan" | "door" | "sensor"
    room     = Column(String, nullable=False)       # "living_room" | "bedroom"...
    status   = Column(Boolean, default=False)       # bật/tắt
    value    = Column(Float, default=0.0)           # độ sáng, tốc độ quạt...
    gpio_pin = Column(Integer, nullable=True)       # chân GPIO trên ESP32
    created_at = Column(DateTime, default=func.now())

class SensorData(Base):
    __tablename__ = "sensor_data"
    id          = Column(Integer, primary_key=True, index=True)
    device_id   = Column(Integer, nullable=False)
    temperature = Column(Float, nullable=True)
    humidity    = Column(Float, nullable=True)
    gas_level   = Column(Float, nullable=True)
    motion      = Column(Boolean, nullable=True)
    recorded_at = Column(DateTime, default=func.now())