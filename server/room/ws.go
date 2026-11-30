package room

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"

	"laloba/server/protocol"
)

// client is one WebSocket. Messages go out through a buffered channel so the
// room never waits on a slow browser; one that falls too far behind is cut.
type client struct {
	send   chan []byte
	done   chan struct{}
	once   sync.Once
	cancel context.CancelFunc
}

func (c *client) Send(msg []byte) {
	select {
	case <-c.done:
	case c.send <- msg:
	default:
		c.close()
	}
}

func (c *client) close() {
	c.once.Do(func() {
		close(c.done)
		c.cancel()
	})
}

// ServeWS is the /ws endpoint. The first message must be crear_mesa or
// unirse; after that every message goes to that table.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		// En desarrollo la web corre en Vite (:5173) y el servidor en :8080.
		OriginPatterns: []string{"localhost:*", "127.0.0.1:*"},
	})
	if err != nil {
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(1 << 16)

	ctx, cancel := context.WithCancel(r.Context())
	c := &client{send: make(chan []byte, 64), done: make(chan struct{}), cancel: cancel}
	defer c.close()

	go func() {
		for {
			select {
			case <-c.done:
				return
			case msg := <-c.send:
				wctx, wcancel := context.WithTimeout(ctx, 10*time.Second)
				err := conn.Write(wctx, websocket.MessageText, msg)
				wcancel()
				if err != nil {
					c.close()
					return
				}
			}
		}
	}()

	var room *Room
	defer func() {
		if room != nil {
			room.Post(c, "salir", nil)
		}
	}()

	for {
		_, msg, err := conn.Read(ctx)
		if err != nil {
			return
		}
		var env protocol.Envelope
		if json.Unmarshal(msg, &env) != nil {
			sendError(c, errBadMsg)
			continue
		}
		switch env.Type {
		case "crear_mesa":
			var d protocol.CrearMesa
			if json.Unmarshal(env.Data, &d) != nil {
				sendError(c, errBadMsg)
				continue
			}
			if room != nil {
				room.Post(c, "salir", nil)
			}
			room = h.Create()
			data, _ := json.Marshal(protocol.Unirse{Nombre: d.Nombre})
			room.Post(c, "unirse", data)
		case "unirse":
			var d protocol.Unirse
			if json.Unmarshal(env.Data, &d) != nil {
				sendError(c, errBadMsg)
				continue
			}
			found := h.Get(d.Codigo)
			if found == nil {
				sendError(c, errors.New("No existe esa mesa. Revisá el código."))
				continue
			}
			if room != nil && room != found {
				room.Post(c, "salir", nil)
			}
			room = found
			room.Post(c, "unirse", env.Data)
		default:
			if room == nil {
				sendError(c, errNotSeated)
				continue
			}
			if !room.Post(c, env.Type, env.Data) {
				sendError(c, errors.New("La mesa se cerró."))
				room = nil
			}
		}
	}
}
