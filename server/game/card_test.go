package game

import "testing"

func TestNewDeck(t *testing.T) {
	deck := NewDeck()
	if len(deck) != DeckSize {
		t.Fatalf("el mazo tiene %d cartas, quería %d", len(deck), DeckSize)
	}
	seen := map[int]bool{}
	jokers := 0
	copies := map[[2]int]int{}
	for _, card := range deck {
		if seen[card.ID] {
			t.Fatalf("ID repetido: %d", card.ID)
		}
		seen[card.ID] = true
		if card.IsJoker() {
			jokers++
			continue
		}
		copies[[2]int{card.Rank, int(card.Suit)}]++
	}
	if jokers != 4 {
		t.Fatalf("hay %d jokers, quería 4", jokers)
	}
	for k, n := range copies {
		if n != 2 {
			t.Fatalf("la carta %v está %d veces, quería 2", k, n)
		}
	}
	// El helper de los tests usa la misma numeración que el mazo.
	for _, card := range deck {
		if card.IsJoker() {
			continue
		}
		if got := c(card.String()); got.ID != card.ID && got.ID+52 != card.ID {
			t.Fatalf("c(%q) = %d, el mazo dice %d", card.String(), got.ID, card.ID)
		}
	}
}

func TestPoints(t *testing.T) {
	tests := map[string]int{"2♠": 2, "10♥": 10, "J♦": 11, "Q♣": 12, "K♠": 13, "A♥": 14, "JK1": 15}
	for s, want := range tests {
		if got := c(s).Points(); got != want {
			t.Errorf("%s vale %d, quería %d", s, got, want)
		}
	}
	if got := HandPoints(cs("A♥ K♠ JK1")); got != 42 {
		t.Errorf("mano = %d, quería 42", got)
	}
}

func TestIsTwin(t *testing.T) {
	if !c("K♥").IsTwin(c("K♥'")) {
		t.Error("K♥ y K♥' son gemelas")
	}
	if c("K♥").IsTwin(c("K♥")) {
		t.Error("una carta no es gemela de sí misma")
	}
	if c("K♥").IsTwin(c("K♦'")) {
		t.Error("distinto palo no es gemela")
	}
	if c("JK1").IsTwin(c("JK2")) {
		t.Error("los jokers no tienen gemela")
	}
}
