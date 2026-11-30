package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"laloba/server/room"
)

func TestMux(t *testing.T) {
	dir := t.TempDir()
	must(t, os.WriteFile(filepath.Join(dir, "index.html"), []byte("<h1>La Loba</h1>"), 0o644))
	must(t, os.MkdirAll(filepath.Join(dir, "assets"), 0o755))
	must(t, os.WriteFile(filepath.Join(dir, "assets", "app.js"), []byte("console.log(1)"), 0o644))

	srv := httptest.NewServer(newMux(dir, room.NewHub(time.Second, time.Second)))
	defer srv.Close()

	tests := []struct {
		name, path, want string
		code             int
	}{
		{"healthcheck", "/healthz", "ok", http.StatusOK},
		{"raíz", "/", "La Loba", http.StatusOK},
		{"archivo estático", "/assets/app.js", "console.log", http.StatusOK},
		{"ruta del cliente cae en index", "/mesa/LUNA-42", "La Loba", http.StatusOK},
		{"no se escapa del directorio", "/../../etc/passwd", "La Loba", http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			res, err := http.Get(srv.URL + tt.path)
			must(t, err)
			defer res.Body.Close()
			body, _ := io.ReadAll(res.Body)
			if res.StatusCode != tt.code {
				t.Fatalf("código = %d, quería %d", res.StatusCode, tt.code)
			}
			if !strings.Contains(string(body), tt.want) {
				t.Fatalf("cuerpo = %q, quería que contenga %q", body, tt.want)
			}
		})
	}
}

func TestMissingBuild(t *testing.T) {
	srv := httptest.NewServer(newMux(t.TempDir(), room.NewHub(time.Second, time.Second)))
	defer srv.Close()
	res, err := http.Get(srv.URL + "/")
	must(t, err)
	res.Body.Close()
	if res.StatusCode != http.StatusNotFound {
		t.Fatalf("código = %d, quería 404 sin build", res.StatusCode)
	}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
