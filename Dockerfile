FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY selfagent selfagent
COPY web web
COPY skins skins
RUN useradd -m self && mkdir /data && chown self /data
USER self
ENV SELF_DATA=/data SELF_HOST=0.0.0.0 SELF_PORT=8077 PYTHONUNBUFFERED=1
EXPOSE 8077
CMD ["python", "-m", "selfagent"]
