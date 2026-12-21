FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.12.12 /uv /uvx /bin/
WORKDIR /app/apps/api
ENV UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1
COPY apps/api/ ./
COPY eval/results.json /app/eval/results.json
RUN uv sync --locked --no-dev --group research --extra postgres
RUN useradd --create-home --uid 10001 nabz && mkdir -p /app/apps/api/data && chown -R nabz:nabz /app
ENV UV_CACHE_DIR=/tmp/uv-cache
USER nabz
EXPOSE 8000
CMD ["sh", "-c", "uv run --locked --no-dev --group research --extra postgres alembic upgrade head && exec uv run --locked --no-dev --group research --extra postgres uvicorn nabz.main:app --host 0.0.0.0 --port 8000"]
