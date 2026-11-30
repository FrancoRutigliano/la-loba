package game

import (
	"strconv"
	"strings"
	"testing"
)

// c parses a card like "A♥", "10♠" or "K♦". A trailing ' takes the twin from
// the second deck ("K♥'"). Jokers are "JK1" to "JK4".
func c(s string) Card {
	if n, ok := strings.CutPrefix(s, "JK"); ok {
		i, _ := strconv.Atoi(n)
		return Card{ID: 104 + i - 1, Suit: Joker}
	}
	deck := 0
	if t, ok := strings.CutSuffix(s, "'"); ok {
		deck, s = 1, t
	}
	r := []rune(s)
	suit := map[rune]Suit{'♠': Picas, '♥': Corazones, '♦': Diamantes, '♣': Treboles}[r[len(r)-1]]
	rank := map[string]int{"A": 1, "J": 11, "Q": 12, "K": 13}[string(r[:len(r)-1])]
	if rank == 0 {
		rank, _ = strconv.Atoi(string(r[:len(r)-1]))
	}
	return Card{ID: deck*52 + int(suit-1)*13 + rank - 1, Rank: rank, Suit: suit}
}

// cs parses space-separated cards.
func cs(s string) []Card {
	var out []Card
	for _, f := range strings.Fields(s) {
		out = append(out, c(f))
	}
	return out
}

// ids parses cards and returns their IDs.
func ids(s string) []int {
	var out []int
	for _, card := range cs(s) {
		out = append(out, card.ID)
	}
	return out
}

// table builds a game already dealt, with player 0 about to draw. hands[i]
// is the hand of player i; the deck and pozo are given top-last.
func table(t *testing.T, deck, pozo string, hands ...string) *Game {
	t.Helper()
	names := make([]string, len(hands))
	for i := range hands {
		names[i] = "J" + strconv.Itoa(i)
	}
	g, err := New(names, 1)
	if err != nil {
		t.Fatal(err)
	}
	for i, h := range hands {
		g.Players[i].Hand = cs(h)
	}
	g.Deck, g.Pozo = cs(deck), cs(pozo)
	g.Dealer = len(hands) - 1
	g.Turn = 0
	g.Phase = PhaseDraw
	return g
}

// ok unwraps a meld constructor, panicking on a bad test fixture.
func ok(m Meld, err error) Meld {
	if err != nil {
		panic(err)
	}
	return m
}

// lay puts a meld on the table owned by player owner and returns its ID.
func lay(g *Game, owner int, m Meld) int {
	g.nextMeld++
	m.ID, m.Owner = g.nextMeld, owner
	g.Melds = append(g.Melds, &m)
	return m.ID
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if got != want {
		t.Fatalf("error = %v, quería %v", got, want)
	}
}

func handString(h []Card) string {
	parts := make([]string, len(h))
	for i, card := range h {
		parts[i] = card.String()
	}
	return strings.Join(parts, " ")
}
