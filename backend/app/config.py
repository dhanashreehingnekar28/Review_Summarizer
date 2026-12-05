from pydantic_settings import BaseSettings
from functools import lru_cache
import secrets


class Settings(BaseSettings):
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    database_path: str = "./reviewsense.db"
    ai_mode: str = "auto"  # "auto", "live", "demo"

    # Authentication & Security
    jwt_secret_key: str = "guestbook-dev-secret-change-in-production"
    jwt_expire_minutes: int = 720  # 12 hours
    initial_admin_name: str = ""
    initial_admin_email: str = ""
    initial_admin_password: str = ""

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

    @property
    def is_live_ai(self) -> bool:
        if self.ai_mode == "demo":
            return False
        if self.ai_mode == "live":
            return bool(self.gemini_api_key.strip())
        return bool(self.gemini_api_key.strip())


@lru_cache()
def get_settings() -> Settings:
    return Settings()
