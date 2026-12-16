# FastAPI backend image. Built by Render from render.yaml (build context: apps/api).
FROM python:3.12-slim

# uv, pinned to the version used in development.
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv

ENV PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

WORKDIR /app

# Dependencies first, so this layer is cached until uv.lock changes.
# --locked fails the build if uv.lock is out of date; --no-dev skips pytest, ruff and httpx.
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-dev --no-install-project

COPY app ./app

RUN useradd --create-home --uid 1000 appuser
USER appuser

ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000

# The host may set PORT; fall back to 8000 for local runs.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
