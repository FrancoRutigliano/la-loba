// Package game is the rules engine of La Loba. It has no networking: the
// server drives it one action at a time and it validates every move against
// REGLAS.md.
package game

import "strconv"

// Suit of a card. Jokers have the Joker suit and rank 0.
type Suit uint8

const (
	Joker Suit = iota
	Picas
	Corazones
	Diamantes
	Treboles
)

var suitSymbols = [...]string{"JK", "♠", "♥", "♦", "♣"}

// Card is one of the 108 cards. ID is unique across both decks, so a card
// and its twin from the other deck are told apart by ID.
type Card struct {
	ID   int  `json:"id"`
	Rank int  `json:"rank"` // 1 = As … 13 = K; 0 for jokers
	Suit Suit `json:"suit"`
}

// DeckSize is two poker decks plus four jokers.
const DeckSize = 2*52 + 4

// NewDeck returns the 108 cards in a fixed order. The ID of a regular card is
// deck*52 + (suit-1)*13 + (rank-1); jokers are 104 to 107.
func NewDeck() []Card {
	cards := make([]Card, 0, DeckSize)
	for d := range 2 {
		for s := Picas; s <= Treboles; s++ {
			for r := 1; r <= 13; r++ {
				cards = append(cards, Card{ID: d*52 + int(s-1)*13 + r - 1, Rank: r, Suit: s})
			}
		}
	}
	for j := range 4 {
		cards = append(cards, Card{ID: 104 + j, Suit: Joker})
	}
	return cards
}

// IsJoker reports whether the card is a joker.
func (c Card) IsJoker() bool { return c.Suit == Joker }

// Points is what the card costs when it is left in a losing hand:
// 2–10 their number, J 11, Q 12, K 13, As 14, joker 15.
func (c Card) Points() int {
	switch {
	case c.IsJoker():
		return 15
	case c.Rank == 1:
		return 14
	default:
		return c.Rank
	}
}

// IsTwin reports whether o is the same rank and suit as c from the other deck.
func (c Card) IsTwin(o Card) bool {
	return !c.IsJoker() && c.Rank == o.Rank && c.Suit == o.Suit && c.ID != o.ID
}

func (c Card) String() string {
	if c.IsJoker() {
		return "JK"
	}
	var r string
	switch c.Rank {
	case 1:
		r = "A"
	case 11:
		r = "J"
	case 12:
		r = "Q"
	case 13:
		r = "K"
	default:
		r = strconv.Itoa(c.Rank)
	}
	return r + suitSymbols[c.Suit]
}

// HandPoints adds up the points of the cards left in a hand.
func HandPoints(hand []Card) int {
	total := 0
	for _, c := range hand {
		total += c.Points()
	}
	return total
}
