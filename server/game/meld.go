package game

// MeldKind tells patas from escaleras.
type MeldKind string

const (
	Pata     MeldKind = "pata"
	Escalera MeldKind = "escalera"
)

// Meld is a play lying on the table.
//
// For an escalera, Cards are in order and Start is the value of Cards[0]:
// card i stands for Start+i, from 1 (As abajo) to 14 (As arriba). That is how
// a joker knows which number it replaces.
type Meld struct {
	ID    int      `json:"id"`
	Kind  MeldKind `json:"kind"`
	Owner int      `json:"owner"`
	Start int      `json:"start,omitempty"`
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

// NewEscalera validates a new escalera whose first card stands for start.
func NewEscalera(start int, cards []Card) (Meld, error) {
	if err := validateEscalera(start, cards); err != nil {
		return Meld{}, err
	}
	return Meld{Kind: Escalera, Start: start, Cards: cards}, nil
}

func validateEscalera(start int, cards []Card) error {
	if len(cards) < 3 {
		return ErrEscaleraShort
	}
	if start < 1 || start+len(cards)-1 > 14 {
		return ErrEscaleraRange
	}
	var suit Suit
	real := 0
	for i, c := range cards {
		v := start + i
		if c.IsJoker() {
			if i > 0 && cards[i-1].IsJoker() {
				return ErrJokersTogether
			}
			continue
		}
		real++
		if suit == Joker {
			suit = c.Suit
		} else if c.Suit != suit {
			return ErrEscaleraSuit
		}
		switch {
		case c.Rank == 1 && v != 1 && v != 14:
			return ErrAceMiddle
		case c.Rank != 1 && c.Rank != v:
			return ErrEscaleraSeq
		}
	}
	if real < 2 {
		return ErrFewRealCards
	}
	return nil
}

// AcceptsTwin reports whether c can be sopada on this pata: it must be the
// twin of one of its cards (same number and same suit, other deck).
func (m *Meld) AcceptsTwin(c Card) bool {
	if m.Kind != Pata {
		return false
	}
	for _, mc := range m.Cards {
		if mc.IsTwin(c) {
			return true
		}
	}
	return false
}

// JokerLocked reports whether the card at index i is a joker enclosed between
// real cards. Two jokers are never adjacent, so any joker that is not at an
// end is enclosed.
func (m *Meld) JokerLocked(i int) bool {
	return m.Kind == Escalera && m.Cards[i].IsJoker() && i > 0 && i < len(m.Cards)-1
}

// Rearrange applies a sope on an escalera. The caller sends the whole new
// escalera (start and cards in order), which must hold every card already on
// the table plus `added` new ones. Real cards keep their value, enclosed
// jokers keep theirs, and a free joker (at an end) may move wherever the
// player wants as long as the escalera stays valid.
func (m *Meld) Rearrange(start int, cards []Card, added int) error {
	if m.Kind != Escalera {
		return ErrBadPlay
	}
	if len(cards) != len(m.Cards)+added {
		return ErrTableCards
	}
	oldValue := make(map[int]int, len(m.Cards))
	locked := map[int]bool{}
	for i, c := range m.Cards {
		oldValue[c.ID] = m.Start + i
		if m.JokerLocked(i) {
			locked[c.ID] = true
		}
	}

	kept, moved := 0, false
	for i, c := range cards {
		old, onTable := oldValue[c.ID]
		if !onTable {
			continue
		}
		kept++
		v := start + i
		switch {
		case v == old:
		case !c.IsJoker():
			return ErrTableCards
		case locked[c.ID]:
			return ErrLockedJoker
		default:
			moved = true
		}
	}
	if kept != len(m.Cards) {
		return ErrTableCards
	}
	if added == 0 && !moved {
		return ErrNothingChanged
	}
	if err := validateEscalera(start, cards); err != nil {
		return err
	}
	m.Start, m.Cards = start, cards
	return nil
}
