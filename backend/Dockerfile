FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api \
 && mkdir /out/pdfs

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
COPY --from=build --chown=nonroot:nonroot /out/pdfs /data/pdfs
ENV GIN_MODE=release PDF_DIR=/data/pdfs
EXPOSE 8080
ENTRYPOINT ["/api"]
