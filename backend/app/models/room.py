from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from ..database import get_db
from ..models.room import Room
from ..models.device import Device
from pydantic import BaseModel
 
router = APIRouter()
 
 
# ─── Schemas ──────────────────────────────────────────────────────────────────
 
class RoomCreate(BaseModel):
    name: str
    floor: int = 1
    icon: str = "default"
 
 
class RoomUpdate(BaseModel):
    name: str | None = None
    floor: int | None = None
    icon: str | None = None
 
 
class RoomResponse(BaseModel):
    id: int
    name: str
    floor: int
    icon: str
    device_count: int = 0
    active_device_count: int = 0
    sensor_count: int = 0
 
    class Config:
        from_attributes = True
 
 
# ─── Endpoints ────────────────────────────────────────────────────────────────
 
# Lấy danh sách phòng (kèm thống kê thiết bị)
@router.get("/", response_model=List[RoomResponse])
def get_rooms(floor: int | None = None, db: Session = Depends(get_db)):
    rooms = db.query(Room)
    if floor is not None:
        rooms = rooms.filter(Room.floor == floor)
    rooms = rooms.all()
 
    result = []
    for room in rooms:
        # Đếm thiết bị theo tên phòng (khớp với field `room` trong Device)
        devices = db.query(Device).filter(Device.room == room.name).all()
        device_count = len(devices)
        active_count = sum(1 for d in devices if d.status)
 
        result.append(RoomResponse(
            id=room.id,
            name=room.name,
            floor=room.floor,
            icon=room.icon,
            device_count=device_count,
            active_device_count=active_count,
            sensor_count=0,  # Mở rộng sau khi có sensor gắn với room
        ))
    return result
 
 
# Lấy 1 phòng theo id
@router.get("/{room_id}", response_model=RoomResponse)
def get_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
 
    devices = db.query(Device).filter(Device.room == room.name).all()
    return RoomResponse(
        id=room.id,
        name=room.name,
        floor=room.floor,
        icon=room.icon,
        device_count=len(devices),
        active_device_count=sum(1 for d in devices if d.status),
        sensor_count=0,
    )
 
 
# Thêm phòng mới
@router.post("/", response_model=RoomResponse)
def create_room(room: RoomCreate, db: Session = Depends(get_db)):
    # Kiểm tra tên phòng bị trùng
    existing = db.query(Room).filter(Room.name == room.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Room name already exists")
 
    db_room = Room(**room.model_dump())
    db.add(db_room)
    db.commit()
    db.refresh(db_room)
    return RoomResponse(id=db_room.id, name=db_room.name, floor=db_room.floor, icon=db_room.icon)
 
 
# Cập nhật phòng
@router.patch("/{room_id}", response_model=RoomResponse)
def update_room(room_id: int, update: RoomUpdate, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
 
    if update.name is not None:
        room.name = update.name
    if update.floor is not None:
        room.floor = update.floor
    if update.icon is not None:
        room.icon = update.icon
 
    db.commit()
    db.refresh(room)
    return RoomResponse(id=room.id, name=room.name, floor=room.floor, icon=room.icon)
 
 
# Xóa phòng
@router.delete("/{room_id}")
def delete_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    db.delete(room)
    db.commit()
    return {"message": "Room deleted"}
 