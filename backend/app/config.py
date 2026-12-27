from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://ridesync:ridesync@postgres:5432/ridesync"
    redis_url: str = "redis://redis:6379/0"
    osrm_url: str = "https://router.project-osrm.org"

    ollama_url: str = "http://ollama:11434"
    ollama_model: str = "qwen3:4b-instruct"
    ollama_timeout_seconds: float = 20

    simulation_speed: float = 10
    simulation_tick_seconds: float = 0.1
    session_ttl_seconds: int = 24 * 60 * 60


settings = Settings()
