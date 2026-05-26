import uuid
from datetime import datetime

from pydantic import BaseModel


class ChatRequest(BaseModel):
    content: str


class MessageResponse(BaseModel):
    id: uuid.UUID
    role: str
    content: str
    tool_name: str | None = None
    tool_input: dict | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
