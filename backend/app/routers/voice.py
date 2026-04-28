import os
import json
import requests
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.device import Device

router = APIRouter()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "AIzaSyAn5PEqcuQibiCym1whBjrpixDVfB9hXlc")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

class VoiceCommand(BaseModel):
    text: str

def build_prompt(text: str, devices: list) -> str:
    device_list = "\n".join(
        f"- ID {d.id}: {d.name} (loại: {d.type}, phòng: {d.room}, trạng thái: {'bật' if d.status else 'tắt'})"
        for d in devices
    )
    return f"""Bạn là trợ lý điều khiển nhà thông minh. Dựa vào danh sách thiết bị và lệnh của người dùng, hãy trả về JSON.

Danh sách thiết bị:
{device_list}

Lệnh người dùng: "{text}"

Trả về JSON theo định dạng:
{{"device_id": <số id>, "action": "turn_on" hoặc "turn_off" hoặc "set_value", "value": <số 0-100, chỉ khi action là set_value>, "response": "<câu trả lời tự nhiên bằng tiếng Việt>"}}

Chỉ trả về JSON, không giải thích thêm."""

def call_gemini(prompt: str) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    
    res = requests.post(
        url,
        json={"contents": [{"parts": [{"text": prompt}]}]},
        timeout=20
    )
    
    if not res.ok:
        raise HTTPException(status_code=502, detail=f"Gemini API lỗi: {res.text[:200]}")

    content = res.json()["candidates"][0]["content"]["parts"][0]["text"]
    
    # Xóa markdown code block
    content = content.strip()
    if content.startswith("```"):
        content = content.split("```")[1]  # lấy phần giữa
        if content.startswith("json"):
            content = content[4:]          # bỏ chữ "json"
    content = content.strip()
    
    return json.loads(content)
@router.post("/command")
def voice_command(cmd: VoiceCommand, db: Session = Depends(get_db)):
    if not cmd.text.strip():
        raise HTTPException(status_code=400, detail="text required")

    devices = db.query(Device).all()
    if not devices:
        raise HTTPException(status_code=404, detail="Không có thiết bị nào")

    try:
        prompt = build_prompt(cmd.text, devices)
        result = call_gemini(prompt)
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Gemini trả về format không hợp lệ")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    device_id = result.get("device_id")
    action = result.get("action")

    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy thiết bị ID {device_id}")

    if action == "turn_on":
        device.status = True
    elif action == "turn_off":
        device.status = False
    elif action == "set_value" and result.get("value") is not None:
        device.value = float(result["value"])

    db.commit()
    db.refresh(device)

    return {
        "ok": True,
        "command": cmd.text,
        "action": action,
        "device": {
            "id": device.id,
            "name": device.name,
            "status": device.status,
            "value": device.value
        },
        "natural_response": result.get("response", "Đã thực hiện lệnh thành công.")
    }