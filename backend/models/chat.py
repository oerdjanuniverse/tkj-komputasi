from datetime import datetime

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=2, max_length=1200)


class ChatMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    created_at: datetime