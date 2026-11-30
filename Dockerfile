# 1) Web: React + Vite
FROM node:24-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# 2) Servidor: Go
FROM golang:1.26-alpine AS server
WORKDIR /server
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /laloba .

# 3) Imagen final, chica
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=server /laloba /app/laloba
COPY --from=web /web/dist /app/web
ENV STATIC_DIR=/app/web
EXPOSE 8080
ENTRYPOINT ["/app/laloba"]
