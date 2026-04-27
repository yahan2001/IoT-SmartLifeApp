from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime
from sqlalchemy.sql import func
from ..database import Base

class Device(Base):
    __tablename__ = "devices"
    id         = Column(Integer, primary_key=True, index=True)
    name       = Column(String(100), nullable=False)
    type       = Column(String(50), nullable=False)
    room       = Column(String(50), nullable=False)
    status     = Column(Boolean, default=False)
    value      = Column(Float, default=0.0)
    gpio_pin   = Column(Integer, nullable=True)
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