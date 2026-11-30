package game

// MeldKind tells patas from escaleras.
type MeldKind string

const (
	Pata MeldKind = "pata"
)

// Meld is a play lying on the table.
type Meld struct {
	ID    int      `json:"id"`
	Kind  MeldKind `json:"kind"`
	Owner int      `json:"owner"`
	Cards []Card   `json:"cards"`
}

// NewPata validates three cards of the same number and different suits.
func NewPata(cards []Card) (Meld, error) {
	if len(cards) != 3 {
		return Meld{}, ErrPataSize
	}
	suits := map[Suit]bool{}
	for _, c := range cards {
		if c.IsJoker() {
			return Meld{}, ErrPataJoker
		}
		if c.Rank != cards[0].Rank {
			return Meld{}, ErrPataRank
		}
		if suits[c.Suit] {
			return Meld{}, ErrPataSuits
		}
		suits[c.Suit] = true
	}
	return Meld{Kind: Pata, Cards: cards}, nil
}
