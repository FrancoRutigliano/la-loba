// Package room runs the tables: each Room owns one game and processes every
// action in its own goroutine, so the game needs no locks.
package room

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	mrand "math/rand/v2"
	"strings"
	"sync"
	"time"
)

const (
	// TurnTimeout is how long a player has before the table plays for them.
	TurnTimeout = 60 * time.Second
	// IdleTimeout closes a table nobody is connected to.
	IdleTimeout = 30 * time.Minute
)

var codeWords = []string{
	"LUNA", "MATE", "FAROL", "PLAZA", "CEIBO", "PAMPA", "RANCHO", "LOBA",
	"TERO", "HORNERO", "ALJIBE", "GLORIETA", "TORTA", "FOGON", "QUINTA",
}

// Hub keeps the open tables by code.
type Hub struct {
	mu          sync.Mutex
	rooms       map[string]*Room
	turnTimeout time.Duration
	idleTimeout time.Duration
}

// NewHub returns an empty hub. Tests use short timeouts.
func NewHub(turnTimeout, idleTimeout time.Duration) *Hub {
	return &Hub{rooms: map[string]*Room{}, turnTimeout: turnTimeout, idleTimeout: idleTimeout}
}

// Create opens a new table with a fresh code like LUNA-42.
func (h *Hub) Create() *Room {
	h.mu.Lock()
	defer h.mu.Unlock()
	var code string
	for {
		code = fmt.Sprintf("%s-%02d", codeWords[mrand.IntN(len(codeWords))], mrand.IntN(100))
		if _, taken := h.rooms[code]; !taken {
			break
		}
	}
	r := newRoom(code, h)
	h.rooms[code] = r
	go r.run()
	return r
}

// Get finds a table by code, ignoring case and spaces.
func (h *Hub) Get(code string) *Room {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.rooms[strings.ToUpper(strings.TrimSpace(code))]
}

func (h *Hub) remove(code string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.rooms, code)
}

func newToken() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
