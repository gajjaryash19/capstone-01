from pydantic import BaseModel


class SystemResponse(BaseModel):
    app_name: str
    version: str
    status: str