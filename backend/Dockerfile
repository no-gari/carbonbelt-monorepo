FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Build deps for siwe → web3 → eth-account → coincurve, plus libpq for psycopg2
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    libssl-dev \
    libffi-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# App Runner sets PORT but we default to 8000 for local docker run
ENV PORT=8000
EXPOSE 8000

# `migrate` is idempotent — safe to run on every container start.
# Daphne handles both HTTP and WebSocket on the same port.
CMD sh -c "python manage.py migrate --noinput && \
           daphne -b 0.0.0.0 -p ${PORT:-8000} config.asgi:application"
