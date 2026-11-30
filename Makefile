.PHONY: dev dev-server dev-web test types build docker

# Desarrollo: servidor Go en :8080 y Vite en :5173 (abrí http://localhost:5173)
dev:
	$(MAKE) -j2 dev-server dev-web

dev-server:
	cd server && go run .

dev-web:
	cd web && npm run dev

test:
	cd server && go vet ./... && go test ./...
	cd web && npm run typecheck && npm test

# Regenera web/src/protocol/types.ts desde server/protocol
types:
	cd server && go tool tygo generate

build:
	cd web && npm run build
	cd server && go build -o ../bin/laloba .

docker:
	docker build -t laloba .
