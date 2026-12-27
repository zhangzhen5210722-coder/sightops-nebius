FROM python:3.12-slim

WORKDIR /app

COPY server/requirements.txt ./server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt

COPY index.html styles.css app.js blueprints.js LICENSE README.md ./
COPY server ./server

ENV SIGHTOPS_PORT=8080
ENV NEBIUS_CLOUD_REGION=eu-north1
EXPOSE 8080

CMD ["uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8080", "--app-dir", "/app/server"]
