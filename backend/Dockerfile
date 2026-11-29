# NexCV API image. The Playwright base image already contains Chromium and its system libraries,
# which the PDF engine needs (a plain Python runtime does not have them).
FROM mcr.microsoft.com/playwright/python:v1.49.1-noble
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && python -m playwright install --with-deps chromium
COPY . .
RUN useradd -m nexcv && mkdir -p /app/storage && chown -R nexcv /app
USER nexcv
EXPOSE 8000
# One worker per small instance keeps Chromium memory bounded; scale out with more instances.
CMD ["sh", "-c", "alembic upgrade head && gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 1 --bind 0.0.0.0:${PORT:-8000} --timeout 90"]
