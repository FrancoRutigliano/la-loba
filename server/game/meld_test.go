package game

import "testing"

func TestNewPata(t *testing.T) {
	tests := []struct {
		name, cards string
		want        error
	}{
		{"tres palos distintos", "K♠ K♥ K♦", nil},
		{"palo repetido", "K♠ K♠' K♦", ErrPataSuits},
		{"con joker", "K♠ K♥ JK1", ErrPataJoker},
		{"números distintos", "K♠ Q♥ K♦", ErrPataRank},
		{"cuatro cartas", "K♠ K♥ K♦ K♣", ErrPataSize},
		{"dos cartas", "K♠ K♥", ErrPataSize},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewPata(cs(tt.cards))
			wantErr(t, err, tt.want)
		})
	}
}

func TestNewEscalera(t *testing.T) {
	tests := []struct {
		name  string
		start int
		cards string
		want  error
	}{
		{"As abajo", 1, "A♥ 2♥ 3♥", nil},
		{"As arriba", 12, "Q♥ K♥ A♥", nil},
		{"larga", 5, "5♣ 6♣ 7♣ 8♣ 9♣ 10♣", nil},
		{"no da la vuelta", 13, "K♥ A♥ 2♥", ErrEscaleraRange},
		{"As en el medio", 0, "K♥ A♥ 2♥", ErrEscaleraRange},
		{"joker en el medio", 3, "3♥ JK1 5♥", nil},
		{"joker en la punta", 3, "3♥ 4♥ JK1", nil},
		{"jokers separados", 1, "A♥ JK1 3♥ 4♥ JK2 6♥", nil},
		{"dos jokers seguidos", 1, "JK1 JK2 3♥", ErrJokersTogether},
		{"pocas reales", 2, "JK1 3♥ JK2", ErrFewRealCards},
		{"mezcla palos", 3, "3♥ 4♠ 5♥", ErrEscaleraSuit},
		{"no seguidas", 3, "3♥ 5♥ 6♥", ErrEscaleraSeq},
		{"start mal", 4, "3♥ 4♥ 5♥", ErrEscaleraSeq},
		{"corta", 3, "3♥ 4♥", ErrEscaleraShort},
		{"pasa el As", 13, "K♥ JK1 JK2", ErrEscaleraRange},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewEscalera(tt.start, cs(tt.cards))
			wantErr(t, err, tt.want)
		})
	}
}

func TestRearrange(t *testing.T) {
	tests := []struct {
		name        string
		start       int
		table       string // escalera en la mesa
		newStart    int
		newCards    string // escalera completa propuesta
		added       int
		want        error
		lockedJoker int // índice que tiene que quedar encerrado, -1 si no importa
	}{
		{
			name:  "sopar 5 6 7 encierra al joker (ejemplo de REGLAS)",
			start: 1, table: "A♥ 2♥ 3♥ JK1",
			newStart: 1, newCards: "A♥ 2♥ 3♥ JK1 5♥ 6♥ 7♥", added: 3,
			lockedJoker: 3,
		},
		{
			name:  "correr el joker libre para poner el As (ejemplo de REGLAS)",
			start: 3, table: "3♥ 4♥ JK1",
			newStart: 1, newCards: "A♥ JK1 3♥ 4♥", added: 1,
			lockedJoker: 1,
		},
		{
			name:  "poner la carta real donde estaba el joker y correrlo a la punta",
			start: 1, table: "A♥ 2♥ 3♥ JK1",
			newStart: 1, newCards: "A♥ 2♥ 3♥ 4♥ JK1", added: 1,
			lockedJoker: -1,
		},
		{
			name:  "sopar un joker solo en la punta",
			start: 3, table: "3♥ 4♥ 5♥",
			newStart: 3, newCards: "3♥ 4♥ 5♥ JK1", added: 1,
			lockedJoker: -1,
		},
		{
			name:  "el joker encerrado no se mueve",
			start: 1, table: "A♥ JK1 3♥ 4♥",
			newStart: 1, newCards: "A♥ 2♥ 3♥ 4♥ JK1", added: 1,
			want: ErrLockedJoker, lockedJoker: -1,
		},
		{
			name:  "no se cambia de lugar una carta real",
			start: 3, table: "3♥ 4♥ 5♥",
			newStart: 4, newCards: "3♥ 4♥ 5♥ 6♥", added: 1,
			want: ErrTableCards, lockedJoker: -1,
		},
		{
			name:  "no se saca una carta de la mesa",
			start: 3, table: "3♥ 4♥ 5♥ JK1",
			newStart: 3, newCards: "3♥ 4♥ 5♥ 6♥", added: 1,
			want: ErrTableCards, lockedJoker: -1,
		},
		{
			name:  "quedó igual",
			start: 3, table: "3♥ 4♥ 5♥",
			newStart: 3, newCards: "3♥ 4♥ 5♥", added: 0,
			want: ErrNothingChanged, lockedJoker: -1,
		},
		{
			name:  "mover el joker libre sin agregar cartas",
			start: 3, table: "3♥ 4♥ JK1",
			newStart: 2, newCards: "JK1 3♥ 4♥", added: 0,
			lockedJoker: -1,
		},
		{
			name:  "el sope tiene que seguir el palo",
			start: 3, table: "3♥ 4♥ 5♥",
			newStart: 3, newCards: "3♥ 4♥ 5♥ 6♠", added: 1,
			want: ErrEscaleraSuit, lockedJoker: -1,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			m, err := NewEscalera(tt.start, cs(tt.table))
			if err != nil {
				t.Fatal(err)
			}
			err = m.Rearrange(tt.newStart, cs(tt.newCards), tt.added)
			wantErr(t, err, tt.want)
			if err != nil {
				if handString(m.Cards) != handString(cs(tt.table)) || m.Start != tt.start {
					t.Fatalf("una jugada rechazada cambió la mesa: %s", handString(m.Cards))
				}
				return
			}
			if m.Start != tt.newStart || handString(m.Cards) != handString(cs(tt.newCards)) {
				t.Fatalf("quedó %d %s", m.Start, handString(m.Cards))
			}
			if tt.lockedJoker >= 0 && !m.JokerLocked(tt.lockedJoker) {
				t.Fatalf("el joker en %d tendría que estar encerrado", tt.lockedJoker)
			}
		})
	}
}

func TestAcceptsTwin(t *testing.T) {
	m, _ := NewPata(cs("K♠ K♥ K♦"))
	if !m.AcceptsTwin(c("K♥'")) {
		t.Error("la gemela K♥' entra")
	}
	if m.AcceptsTwin(c("K♣")) {
		t.Error("K♣ no está en la pata, no entra")
	}
	if m.AcceptsTwin(c("Q♥'")) {
		t.Error("otro número no entra")
	}
}
