package room

import (
	"encoding/json"
	"errors"
	"fmt"
	mrand "math/rand/v2"
	"strings"
	"time"
	"unicode/utf8"

	"laloba/server/game"
	"laloba/server/protocol"
)

// Conn is a browser connection. Send must not block.
type Conn interface {
	Send(msg []byte)
}

var reactions = map[string]bool{"uh": true, "suerte": true, "dale": true, "cerre": true, "mate": true, "aullido": true}

var (
	errNotSeated  = errors.New("Primero sentate en la mesa.")
	errNotHost    = errors.New("Solo arranca el que creó la mesa.")
	errFewPlayers = errors.New("Hacen falta al menos 2 jugadores.")
	errFull       = errors.New("La mesa está llena: son 6 como máximo.")
	errStarted    = errors.New("La partida ya empezó.")
	errNotStarted = errors.New("La partida todavía no empezó.")
	errNoName     = errors.New("Poné tu nombre.")
	errBadMsg     = errors.New("Mensaje mal armado.")
	errUnknown    = errors.New("Acción desconocida.")
	errBadToken   = errors.New("No encontramos tu lugar en esta mesa.")
)

type seat struct {
	name  string
	token string
	conn  Conn
}

type action struct {
	conn Conn
	typ  string
	data json.RawMessage
}

// Room is one table: the lobby, then the game, round after round.
type Room struct {
	Code    string
	hub     *Hub
	actions chan action
	done    chan struct{}

	seats []*seat
	host  int
	game  *game.Game
	event *protocol.Evento
	seq   int
	rng   *mrand.Rand

	timer    *time.Timer
	deadline time.Time
	turnKey  string
}

func newRoom(code string, hub *Hub) *Room {
	return &Room{
		Code:    code,
		hub:     hub,
		actions: make(chan action, 64),
		done:    make(chan struct{}),
		rng:     mrand.New(mrand.NewPCG(mrand.Uint64(), mrand.Uint64())),
	}
}

// Post hands an action to the table. It returns false if the table closed.
func (r *Room) Post(c Conn, typ string, data json.RawMessage) bool {
	select {
	case r.actions <- action{conn: c, typ: typ, data: data}:
		return true
	case <-r.done:
		return false
	}
}

func (r *Room) run() {
	idle := time.NewTimer(r.hub.idleTimeout)
	defer idle.Stop()
	for {
		var timeout <-chan time.Time
		if r.timer != nil {
			timeout = r.timer.C
		}
		select {
		case a := <-r.actions:
			r.handle(a)
			if r.connected() == 0 {
				idle.Reset(r.hub.idleTimeout)
			} else {
				idle.Stop()
			}
		case <-timeout:
			r.timer = nil
			r.autoplay()
		case <-idle.C:
			r.hub.remove(r.Code)
			if r.timer != nil {
				r.timer.Stop()
			}
			close(r.done)
			return
		}
	}
}

func (r *Room) handle(a action) {
	switch a.typ {
	case "unirse":
		r.join(a)
	case "salir":
		if i := r.seatOf(a.conn); i >= 0 {
			r.seats[i].conn = nil
			r.broadcast()
		}
	case "reaccion":
		var d protocol.Reaccion
		i := r.seatOf(a.conn)
		if i < 0 || json.Unmarshal(a.data, &d) != nil || !reactions[d.Tipo] {
			return
		}
		r.sendAll("reaccion", protocol.ReaccionEnviada{Asiento: i, Tipo: d.Tipo})
	default:
		i := r.seatOf(a.conn)
		if i < 0 {
			sendError(a.conn, errNotSeated)
			return
		}
		if err := r.act(i, a.typ, a.data); err != nil {
			sendError(a.conn, err)
			return
		}
		r.stamp()
		r.updateTimer()
		r.broadcast()
	}
}

func (r *Room) join(a action) {
	var d protocol.Unirse
	if err := json.Unmarshal(a.data, &d); err != nil {
		sendError(a.conn, errBadMsg)
		return
	}
	if d.Token != "" {
		for i, s := range r.seats {
			if s.token == d.Token {
				if s.conn != nil && s.conn != a.conn {
					sendError(s.conn, errors.New("Te conectaste desde otra pestaña."))
				}
				s.conn = a.conn
				send(a.conn, "bienvenida", protocol.Bienvenida{Codigo: r.Code, Token: s.token, Asiento: i})
				r.broadcast()
				return
			}
		}
		if r.game != nil {
			sendError(a.conn, errBadToken)
			return
		}
	}
	if r.game != nil {
		sendError(a.conn, errStarted)
		return
	}
	name := strings.TrimSpace(d.Nombre)
	if name == "" {
		sendError(a.conn, errNoName)
		return
	}
	for utf8.RuneCountInString(name) > 20 {
		_, size := utf8.DecodeLastRuneInString(name)
		name = name[:len(name)-size]
	}
	if len(r.seats) >= game.MaxPlayers {
		sendError(a.conn, errFull)
		return
	}
	s := &seat{name: name, token: newToken(), conn: a.conn}
	r.seats = append(r.seats, s)
	send(a.conn, "bienvenida", protocol.Bienvenida{Codigo: r.Code, Token: s.token, Asiento: len(r.seats) - 1})
	r.broadcast()
}

func (r *Room) act(i int, typ string, data json.RawMessage) error {
	switch typ {
	case "arrancar":
		if i != r.host {
			return errNotHost
		}
		if r.game != nil {
			return errStarted
		}
		return r.newGame(i)
	case "revancha":
		if r.game == nil || r.game.Phase != game.PhaseGameOver {
			return game.ErrWrongPhase
		}
		return r.newGame(i)
	}

	g := r.game
	if g == nil {
		return errNotStarted
	}
	switch typ {
	case "cortar":
		var d protocol.Cortar
		if json.Unmarshal(data, &d) != nil {
			return errBadMsg
		}
		res, err := g.Cut(i, d.Pos)
		if err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "corte", Asiento: i, Exacto: res.Exact}
	case "robar_mazo":
		if err := g.DrawDeck(i); err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "robo", Asiento: i}
	case "levantar_pozo", "jugar":
		var d protocol.Jugar
		if json.Unmarshal(data, &d) != nil {
			return errBadMsg
		}
		top, _ := g.PozoTop()
		var err error
		if typ == "jugar" {
			err = g.Play(i, d.Jugada)
		} else {
			err = g.TakePozo(i, d.Jugada)
		}
		if err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "jugo", Asiento: i, Jugada: &d.Jugada}
		if typ == "levantar_pozo" {
			r.event.Tipo, r.event.Carta = "levanto_pozo", &top
		}
	case "descartar":
		var d protocol.Descartar
		if json.Unmarshal(data, &d) != nil {
			return errBadMsg
		}
		card, found := findCard(g.Players[i].Hand, d.Carta)
		if err := g.Discard(i, d.Carta); err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "descarto", Asiento: i}
		if found {
			r.event.Carta = &card
		}
		if g.RoundWinner == i {
			r.event.Tipo = "tapo"
		}
	case "pasar_sin_tirar":
		var d protocol.PasarSinTirar
		if json.Unmarshal(data, &d) != nil {
			return errBadMsg
		}
		if err := g.PassWithoutDiscard(i, d.Jugadas); err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "paso", Asiento: i}
	case "siguiente_mano":
		if err := g.NextRound(); err != nil {
			return err
		}
		r.event = &protocol.Evento{Tipo: "nueva_mano", Asiento: i}
	default:
		return errUnknown
	}
	return nil
}

func (r *Room) newGame(by int) error {
	if len(r.seats) < game.MinPlayers {
		return errFewPlayers
	}
	names := make([]string, len(r.seats))
	for i, s := range r.seats {
		names[i] = s.name
	}
	g, err := game.New(names, r.rng.Uint64())
	if err != nil {
		return err
	}
	r.game = g
	r.turnKey = ""
	r.event = &protocol.Evento{Tipo: "arranco", Asiento: by}
	return nil
}

// autoplay plays for whoever ran out of time: cut anywhere, or draw and
// throw back the card just drawn.
func (r *Room) autoplay() {
	g := r.game
	if g == nil {
		return
	}
	switch g.Phase {
	case game.PhaseCut:
		cutter := g.Cutter()
		res, _ := g.Cut(cutter, r.rng.Float64())
		r.event = &protocol.Evento{Tipo: "corte", Asiento: cutter, Exacto: res.Exact}
	case game.PhaseDraw, game.PhasePlay:
		who := g.Turn
		if g.Phase == game.PhaseDraw {
			_ = g.DrawDeck(who)
		}
		if g.Phase == game.PhasePlay {
			hand := g.Players[who].Hand
			last := hand[len(hand)-1]
			_ = g.Discard(who, last.ID)
			r.event = &protocol.Evento{Tipo: "tiempo", Asiento: who, Carta: &last}
		}
	default:
		return
	}
	r.stamp()
	r.updateTimer()
	r.broadcast()
}

// stamp numbers the event so browsers animate each one once, even after reconnecting.
func (r *Room) stamp() {
	if r.event != nil {
		r.seq++
		r.event.Seq = r.seq
	}
}

// updateTimer restarts the clock only when the player who must act changes,
// so drawing and then laying down share the same 60 seconds.
func (r *Room) updateTimer() {
	g := r.game
	if g == nil || g.Phase == game.PhaseRoundOver || g.Phase == game.PhaseGameOver {
		r.stopTimer()
		r.turnKey = ""
		return
	}
	who := g.Turn
	if g.Phase == game.PhaseCut {
		who = g.Cutter()
	}
	key := fmt.Sprintf("%d/%d/%t", g.Round, who, g.Phase == game.PhaseCut)
	if key == r.turnKey {
		return
	}
	r.turnKey = key
	r.stopTimer()
	r.deadline = time.Now().Add(r.hub.turnTimeout)
	r.timer = time.NewTimer(r.hub.turnTimeout)
}

func (r *Room) stopTimer() {
	if r.timer != nil {
		r.timer.Stop()
		r.timer = nil
	}
	r.deadline = time.Time{}
}

func (r *Room) view(i int) protocol.Estado {
	v := protocol.Estado{
		Codigo:      r.Code,
		Asiento:     i,
		Anfitrion:   r.host,
		Empezada:    r.game != nil,
		Turno:       -1,
		Reparte:     -1,
		Corta:       -1,
		GanadorMano: -1,
		Ganador:     -1,
		TuMano:      []game.Card{},
		Jugadas:     []game.Meld{},
		Planilla:    [][]int{},
	}
	for _, s := range r.seats {
		v.Jugadores = append(v.Jugadores, protocol.JugadorVista{Nombre: s.name, Conectado: s.conn != nil})
	}
	g := r.game
	if g == nil {
		return v
	}
	for j, p := range g.Players {
		v.Jugadores[j].Puntos = p.Score
		v.Jugadores[j].Afuera = p.Out
		v.Jugadores[j].Cartas = len(p.Hand)
	}
	v.Fase, v.Mano, v.Turno, v.Reparte, v.Corta = g.Phase, g.Round, g.Turn, g.Dealer, g.Cutter()
	v.TuMano = append(v.TuMano, g.Players[i].Hand...)
	if top, ok := g.PozoTop(); ok {
		v.Pozo = &top
	}
	v.PozoCartas, v.MazoCartas = len(g.Pozo), len(g.Deck)
	for _, m := range g.Melds {
		v.Jugadas = append(v.Jugadas, *m)
	}
	v.Planilla = g.Planilla
	v.UltimoCorte = g.LastCut
	v.GanadorMano, v.Ganador = g.RoundWinner, g.Winner
	if !r.deadline.IsZero() {
		v.Vence = r.deadline.UnixMilli()
	}
	if g.Phase == game.PhaseRoundOver || g.Phase == game.PhaseGameOver {
		for _, p := range g.Players {
			v.ManosFinales = append(v.ManosFinales, append([]game.Card{}, p.Hand...))
		}
	}
	v.Evento = r.event
	return v
}

func (r *Room) broadcast() {
	for i, s := range r.seats {
		if s.conn != nil {
			send(s.conn, "estado", r.view(i))
		}
	}
}

func (r *Room) sendAll(typ string, v any) {
	for _, s := range r.seats {
		if s.conn != nil {
			send(s.conn, typ, v)
		}
	}
}

func (r *Room) seatOf(c Conn) int {
	for i, s := range r.seats {
		if s.conn == c {
			return i
		}
	}
	return -1
}

func (r *Room) connected() int {
	n := 0
	for _, s := range r.seats {
		if s.conn != nil {
			n++
		}
	}
	return n
}

func findCard(hand []game.Card, id int) (game.Card, bool) {
	for _, c := range hand {
		if c.ID == id {
			return c, true
		}
	}
	return game.Card{}, false
}

func send(c Conn, typ string, v any) {
	data, err := json.Marshal(v)
	if err != nil {
		return
	}
	msg, err := json.Marshal(protocol.Envelope{Type: typ, Data: data})
	if err != nil {
		return
	}
	c.Send(msg)
}

func sendError(c Conn, err error) {
	send(c, "error", protocol.ErrorMsg{Message: err.Error()})
}
