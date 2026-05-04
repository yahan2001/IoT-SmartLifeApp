from sqlalchemy import Column, Integer, String
from app.database import Base
from fastapi import APIRouter, Depends, HTTPException
 
router = APIRouter()
 
class Room(Base):
    __tablename__ = "rooms"
 
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    floor = Column(Integer, default=1)
    icon = Column(String(50), default="default")  # living, bedroom, kitchen...
 