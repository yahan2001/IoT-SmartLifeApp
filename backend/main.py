from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import devices, sensor, rooms, voice  # gộp vào đây
from dotenv import load_dotenv
import os

load_dotenv()  # Load biến môi trường từ .env

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SmartHouse API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(devices.router, prefix="/api/devices", tags=["Devices"])
app.include_router(sensor.router,  prefix="/api/sensors", tags=["Sensors"])
app.include_router(rooms.router,   prefix="/api/rooms",   tags=["Rooms"])
app.include_router(voice.router,   prefix="/api/voice",   tags=["Voice"])  # thêm đây

@app.get("/")
def root():
    return {"message": "SmartHouse API is running"}