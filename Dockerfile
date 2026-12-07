FROM python:3.10-slim-bookworm
ENV PYTHONUNBUFFERED=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends git libgomp1 && rm -rf /var/lib/apt/lists/*
RUN pip install --upgrade pip==25.3 setuptools==80.9.0 wheel typing_extensions==4.15.0
RUN --mount=type=cache,target=/root/.cache/pip pip install torch==2.5.1+cu121 torchvision==0.20.1+cu121 --extra-index-url https://download.pytorch.org/whl/cu121
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt
RUN git clone https://github.com/xinyu1205/recognize-anything.git vendor/recognize-anything && git -C vendor/recognize-anything checkout 7cb804a8609e9f4b1a50b7f31436d2df40bb9481
COPY app.py engine.py dictionary_service.py translation_service.py ./
COPY web ./web
EXPOSE 7860
CMD ["python", "app.py", "--host", "0.0.0.0"]
