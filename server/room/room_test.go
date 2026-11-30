package room

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"laloba/server/game"
	"laloba/server/protocol"
)

type fakeConn struct{ msgs chan []byte }

func newFake() *fakeConn { return &fakeConn{msgs: make(chan []byte, 512)} }

func (f *fakeConn) Send(b []byte) {
	select {
	case f.msgs <- b:
	default:
	}
}

func raw(v any) json.RawMessage {
	b, _ := json.Marshal(v)
	return b
}

// next waits for the next message of type typ, skipping the others.
func next(t *testing.T, f *fakeConn, typ string) json.RawMessage {
	t.Helper()
	deadline := time.After(2 * time.Second)
	for {
		select {
		case b := <-f.msgs:
			var env protocol.Envelope
			_ = json.Unmarshal(b, &env)
			if env.Type == typ {
				return env.Data
			}
		case <-deadline:
			t.Fatalf("no llegó ningún %q", typ)
		}
	}
}

// until waits for a table state that matches ok.
func until(t *testing.T, f *fakeConn, ok func(protocol.Estado) bool) protocol.Estado {
	t.Helper()
	deadline := time.After(2 * time.Second)
	for {
		select {
		case b := <-f.msgs:
			var env protocol.Envelope
			_ = json.Unmarshal(b, &env)
			if env.Type != "estado" {
				continue
			}
			var e protocol.Estado
			_ = json.Unmarshal(env.Data, &e)
			if ok(e) {
				return e
			}
		case <-deadline:
			t.Fatal("el estado esperado no llegó")
		}
	}
}

func errorMsg(t *testing.T, f *fakeConn) string {
	t.Helper()
	var e protocol.ErrorMsg
	_ = json.Unmarshal(next(t, f, "error"), &e)
	return e.Message
}

// sit creates a table and seats the given players; the first one is the host.
func sit(t *testing.T, hub *Hub, names ...string) (*Room, []*fakeConn, []protocol.Bienvenida) {
	t.Helper()
	r := hub.Create()
	var conns []*fakeConn
	var welcomes []protocol.Bienvenida
	for _, n := range names {
		f := newFake()
		r.Post(f, "unirse", raw(protocol.Unirse{Codigo: r.Code, Nombre: n}))
		var b protocol.Bienvenida
		_ = json.Unmarshal(next(t, f, "bienvenida"), &b)
		conns = append(conns, f)
		welcomes = append(welcomes, b)
	}
	return r, conns, welcomes
}

func TestLobbyYArranque(t *testing.T) {
	r, c, b := sit(t, NewHub(time.Hour, time.Hour), "Ana", "Beto")
	if b[0].Asiento != 0 || b[1].Asiento != 1 || b[0].Token == "" || b[0].Token == b[1].Token {
		t.Fatalf("bienvenidas %+v", b)
	}
	until(t, c[0], func(e protocol.Estado) bool { return len(e.Jugadores) == 2 })

	r.Post(c[1], "arrancar", nil)
	if msg := errorMsg(t, c[1]); msg != errNotHost.Error() {
		t.Fatalf("error = %q", msg)
	}
	r.Post(c[0], "arrancar", nil)
	until(t, c[1], func(e protocol.Estado) bool { return e.Empezada && e.Fase == game.PhaseCut })

	tarde := newFake()
	r.Post(tarde, "unirse", raw(protocol.Unirse{Codigo: r.Code, Nombre: "Caro"}))
	if msg := errorMsg(t, tarde); msg != errStarted.Error() {
		t.Fatalf("error = %q", msg)
	}
}

func TestManosOcultasYTurno(t *testing.T) {
	r, c, _ := sit(t, NewHub(time.Hour, time.Hour), "Ana", "Beto")
	r.Post(c[0], "arrancar", nil)
	e := until(t, c[0], func(e protocol.Estado) bool { return e.Fase == game.PhaseCut })

	cutter := e.Corta
	r.Post(c[cutter], "cortar", raw(protocol.Cortar{Pos: 0.5}))
	for i := range c {
		e = until(t, c[i], func(e protocol.Estado) bool { return e.Fase == game.PhaseDraw })
		if len(e.TuMano) != game.HandSize || e.Jugadores[0].Cartas != 9 || e.Jugadores[1].Cartas != 9 {
			t.Fatalf("asiento %d: mano %d, cartas %+v", i, len(e.TuMano), e.Jugadores)
		}
		if e.Turno != cutter || e.Vence == 0 || e.Pozo == nil {
			t.Fatalf("turno %d vence %d pozo %v", e.Turno, e.Vence, e.Pozo)
		}
	}
	other := 1 - cutter
	r.Post(c[other], "robar_mazo", nil)
	if msg := errorMsg(t, c[other]); msg != game.ErrNotYourTurn.Error() {
		t.Fatalf("error = %q", msg)
	}
	r.Post(c[cutter], "robar_mazo", nil)
	e = until(t, c[cutter], func(e protocol.Estado) bool { return len(e.TuMano) == 10 })
	r.Post(c[cutter], "descartar", raw(protocol.Descartar{Carta: e.TuMano[0].ID}))
	e = until(t, c[other], func(e protocol.Estado) bool { return e.Turno == other })
	if e.Evento == nil || e.Evento.Tipo != "descarto" || e.Pozo.ID != e.Evento.Carta.ID {
		t.Fatalf("evento %+v pozo %+v", e.Evento, e.Pozo)
	}
}

func TestReconexion(t *testing.T) {
	r, c, b := sit(t, NewHub(time.Hour, time.Hour), "Ana", "Beto")
	r.Post(c[0], "arrancar", nil)
	e := until(t, c[1], func(e protocol.Estado) bool { return e.Fase == game.PhaseCut })
	r.Post(c[e.Corta], "cortar", raw(protocol.Cortar{Pos: 0.3}))
	antes := until(t, c[0], func(e protocol.Estado) bool { return len(e.TuMano) == 9 })

	r.Post(c[0], "salir", nil)
	until(t, c[1], func(e protocol.Estado) bool { return !e.Jugadores[0].Conectado })

	vuelve := newFake()
	r.Post(vuelve, "unirse", raw(protocol.Unirse{Codigo: r.Code, Token: b[0].Token}))
	var bien protocol.Bienvenida
	_ = json.Unmarshal(next(t, vuelve, "bienvenida"), &bien)
	if bien.Asiento != 0 {
		t.Fatalf("volvió al asiento %d", bien.Asiento)
	}
	despues := until(t, vuelve, func(e protocol.Estado) bool { return len(e.TuMano) == 9 })
	for i := range antes.TuMano {
		if antes.TuMano[i] != despues.TuMano[i] {
			t.Fatal("al volver tiene otra mano")
		}
	}
	until(t, c[1], func(e protocol.Estado) bool { return e.Jugadores[0].Conectado })

	intruso := newFake()
	r.Post(intruso, "unirse", raw(protocol.Unirse{Codigo: r.Code, Token: "inventado"}))
	if msg := errorMsg(t, intruso); msg != errBadToken.Error() {
		t.Fatalf("error = %q", msg)
	}
}

func TestElTiempoJuegaSolo(t *testing.T) {
	r, c, _ := sit(t, NewHub(60*time.Millisecond, time.Hour), "Ana", "Beto")
	r.Post(c[0], "arrancar", nil)
	// Nadie corta: corta la mesa sola.
	e := until(t, c[0], func(e protocol.Estado) bool { return e.Fase == game.PhaseDraw })
	first := e.Turno
	// Nadie juega: roba y tira solo, y pasa el turno.
	e = until(t, c[0], func(e protocol.Estado) bool { return e.Turno != first })
	if e.Evento == nil || e.Evento.Tipo != "tiempo" || e.Jugadores[first].Cartas != 9 {
		t.Fatalf("evento %+v, cartas %d", e.Evento, e.Jugadores[first].Cartas)
	}
}

func TestReacciones(t *testing.T) {
	r, c, _ := sit(t, NewHub(time.Hour, time.Hour), "Ana", "Beto")
	r.Post(c[1], "reaccion", raw(protocol.Reaccion{Tipo: "mate"}))
	var re protocol.ReaccionEnviada
	_ = json.Unmarshal(next(t, c[0], "reaccion"), &re)
	if re.Asiento != 1 || re.Tipo != "mate" {
		t.Fatalf("reacción %+v", re)
	}
}

func TestWebSocket(t *testing.T) {
	hub := NewHub(time.Hour, time.Hour)
	srv := httptest.NewServer(http.HandlerFunc(hub.ServeWS))
	defer srv.Close()
	url := "ws" + strings.TrimPrefix(srv.URL, "http")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	dial := func() *websocket.Conn {
		conn, _, err := websocket.Dial(ctx, url, nil)
		if err != nil {
			t.Fatal(err)
		}
		return conn
	}
	write := func(conn *websocket.Conn, typ string, v any) {
		msg, _ := json.Marshal(protocol.Envelope{Type: typ, Data: raw(v)})
		if err := conn.Write(ctx, websocket.MessageText, msg); err != nil {
			t.Fatal(err)
		}
	}
	read := func(conn *websocket.Conn, typ string) json.RawMessage {
		for {
			_, msg, err := conn.Read(ctx)
			if err != nil {
				t.Fatal(err)
			}
			var env protocol.Envelope
			_ = json.Unmarshal(msg, &env)
			if env.Type == typ {
				return env.Data
			}
		}
	}

	ana := dial()
	defer ana.CloseNow()
	write(ana, "crear_mesa", protocol.CrearMesa{Nombre: "Ana"})
	var b protocol.Bienvenida
	_ = json.Unmarshal(read(ana, "bienvenida"), &b)
	if b.Codigo == "" || hub.Get(strings.ToLower(b.Codigo)) == nil {
		t.Fatalf("mesa %q", b.Codigo)
	}

	beto := dial()
	defer beto.CloseNow()
	write(beto, "unirse", protocol.Unirse{Codigo: b.Codigo, Nombre: "Beto"})
	read(beto, "bienvenida")
	for {
		var e protocol.Estado
		_ = json.Unmarshal(read(ana, "estado"), &e)
		if len(e.Jugadores) == 2 {
			break
		}
	}

	write(beto, "unirse", protocol.Unirse{Codigo: "NADA-00", Nombre: "Beto"})
	var em protocol.ErrorMsg
	_ = json.Unmarshal(read(beto, "error"), &em)
	if !strings.Contains(em.Message, "No existe") {
		t.Fatalf("error = %q", em.Message)
	}
}
