// Package protocol defines the messages exchanged between the browser and the
// server over the /ws WebSocket. TypeScript types are generated from this
// package with tygo (`make types`): edit here, never in web/src/protocol.
//
// Every message is an Envelope. The browser sends:
//
//	crear_mesa {CrearMesa}   unirse {Unirse}       arrancar
//	cortar {Cortar}          robar_mazo            levantar_pozo {Jugar}
//	jugar {Jugar}            descartar {Descartar} pasar_sin_tirar {PasarSinTirar}
//	siguiente_mano           revancha              reaccion {Reaccion}
//
// The server answers with bienvenida {Bienvenida}, estado {Estado},
// reaccion {ReaccionEnviada} and error {ErrorMsg}.
package protocol

import (
	"encoding/json"

	"laloba/server/game"
)

// Envelope wraps every message in both directions.
type Envelope struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data,omitempty" tstype:"unknown"`
}

// CrearMesa opens a new table; whoever creates it is the host.
type CrearMesa struct {
	Nombre string `json:"nombre"`
}

// Unirse sits at a table. With the token saved from a previous Bienvenida it
// takes the same seat back (reconnection).
type Unirse struct {
	Codigo string `json:"codigo"`
	Nombre string `json:"nombre"`
	Token  string `json:"token,omitempty"`
}

// Cortar is the point of the deck the cutter chose, from 0 (top) to 1.
type Cortar struct {
	Pos float64 `json:"pos"`
}

// Jugar carries one play, for jugar and levantar_pozo.
type Jugar struct {
	Jugada game.Play `json:"jugada"`
}

// Descartar throws a card to the pozo and ends the turn.
type Descartar struct {
	Carta int `json:"carta"`
}

// PasarSinTirar is the special rule to tap later: Jugadas must use the whole hand.
type PasarSinTirar struct {
	Jugadas []game.Play `json:"jugadas"`
}

// Reaccion is one of: uh, suerte, dale, cerre, mate, aullido.
type Reaccion struct {
	Tipo string `json:"tipo"`
}

// Bienvenida confirms the seat. The browser keeps Token to come back.
type Bienvenida struct {
	Codigo  string `json:"codigo"`
	Token   string `json:"token"`
	Asiento int    `json:"asiento"`
}

// ReaccionEnviada tells everyone that a seat reacted.
type ReaccionEnviada struct {
	Asiento int    `json:"asiento"`
	Tipo    string `json:"tipo"`
}

// ErrorMsg is sent when the server rejects an action.
type ErrorMsg struct {
	Message string `json:"message"`
}

// JugadorVista is what everyone sees of a seat.
type JugadorVista struct {
	Nombre    string `json:"nombre"`
	Puntos    int    `json:"puntos"`
	Afuera    bool   `json:"afuera"`
	Cartas    int    `json:"cartas"`
	Conectado bool   `json:"conectado"`
}

// Evento is the last thing that happened, so the browser can animate it.
type Evento struct {
	// Tipo: arranco, corte, robo, levanto_pozo, jugo, descarto, tapo,
	// paso, tiempo, nueva_mano.
	Tipo    string     `json:"tipo"`
	Seq     int        `json:"seq"` // crece con cada evento de la mesa
	Asiento int        `json:"asiento"`
	Jugada  *game.Play `json:"jugada,omitempty"`
	Carta   *game.Card `json:"carta,omitempty"`
	Exacto  bool       `json:"exacto,omitempty"`
}

// Estado is the whole table as one seat sees it: its own hand and only the
// number of cards of the others.
type Estado struct {
	Codigo    string         `json:"codigo"`
	Asiento   int            `json:"asiento"`
	Anfitrion int            `json:"anfitrion"`
	Empezada  bool           `json:"empezada"`
	Jugadores []JugadorVista `json:"jugadores"`

	Fase        game.Phase      `json:"fase,omitempty"`
	Mano        int             `json:"mano"`
	Turno       int             `json:"turno"`
	Reparte     int             `json:"reparte"`
	Corta       int             `json:"corta"`
	TuMano      []game.Card     `json:"tuMano"`
	Pozo        *game.Card      `json:"pozo,omitempty"`
	PozoCartas  int             `json:"pozoCartas"`
	MazoCartas  int             `json:"mazoCartas"`
	Jugadas     []game.Meld     `json:"jugadas"`
	Planilla    [][]int         `json:"planilla"`
	UltimoCorte *game.CutResult `json:"ultimoCorte,omitempty"`
	GanadorMano int             `json:"ganadorMano"`
	Ganador     int             `json:"ganador"`
	// Vence is when the current turn runs out, in Unix milliseconds (0 = no clock).
	Vence int64 `json:"vence"`
	// ManosFinales shows every hand once the round is over, to explain the points.
	ManosFinales [][]game.Card `json:"manosFinales,omitempty"`
	Evento       *Evento       `json:"evento,omitempty"`
}
