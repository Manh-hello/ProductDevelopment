FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

# torch bản CPU (nhỏ hơn nhiều bản CUDA mặc định); requirements.txt yêu cầu torch>=2.2 nên sẽ thỏa sẵn.
COPY requirements.txt .
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch \
 && pip install -r requirements.txt

COPY . .

# Render đặt $PORT; Hugging Face Spaces dùng app_port trong README (ở đây 8001); chạy cục bộ mặc định 8001.
EXPOSE 8001
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT:-8001}"]
