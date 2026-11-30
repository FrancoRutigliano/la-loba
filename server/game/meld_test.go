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
