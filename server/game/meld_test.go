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
