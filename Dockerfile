FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 BI_HOME=/var/bi
RUN useradd --create-home --uid 10001 bi
WORKDIR /app
COPY pyproject.toml ./
COPY src ./src
RUN pip install --no-cache-dir . && mkdir -p /var/bi && chown bi /var/bi
COPY config/tenants.example.yaml ./config/
USER bi
EXPOSE 8080
HEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8080/health')"
CMD ["uvicorn", "beautyintel.api.app:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers"]
