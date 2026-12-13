FROM python:3.12-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends poppler-utils \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY *.py extractor/
USER nobody
EXPOSE 8000
ENTRYPOINT ["python", "-m", "extractor"]
CMD ["serve"]
