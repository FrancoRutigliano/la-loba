package game

import (
	"slices"
	"testing"
)

func TestNewPlayers(t *testing.T) {
	if _, err := New([]string{"solo"}, 1); err != ErrPlayers {
		t.Fatalf("1 jugador: %v", err)
	}
	if _, err := New(make([]string, 7), 1); err != ErrPlayers {
		t.Fatalf("7 jugadores: %v", err)
	}
}

func TestCutAndDeal(t *testing.T) {
	g, err := New([]string{"Ana", "Beto", "Caro"}, 42)
	if err != nil {
		t.Fatal(err)
	}
	if g.Phase != PhaseCut {
		t.Fatalf("fase = %s", g.Phase)
	}
	cutter := g.Cutter()
	if cutter != (g.Dealer+1)%3 {
		t.Fatalf("corta %d, tendría que cortar el de la derecha de %d", cutter, g.Dealer)
	}
	if _, err := g.Cut(g.Dealer, 0.5); err != ErrNotCutter {
		t.Fatalf("cortó el que reparte: %v", err)
	}
	if _, err := g.Cut(cutter, 0.5); err != nil {
		t.Fatal(err)
	}
	for i, p := range g.Players {
		if len(p.Hand) != HandSize {
			t.Fatalf("jugador %d tiene %d cartas", i, len(p.Hand))
		}
	}
	if len(g.Pozo) != 1 || len(g.Deck) != DeckSize-3*HandSize-1 {
		t.Fatalf("pozo %d, mazo %d", len(g.Pozo), len(g.Deck))
	}
	if g.Turn != cutter || g.Phase != PhaseDraw {
		t.Fatalf("arranca %d en fase %s, quería %d robando", g.Turn, g.Phase, cutter)
	}
	// Ninguna carta se perdió ni se repitió.
	seen := map[int]bool{}
	all := append(append(slices.Clone(g.Deck), g.Pozo...), g.Players[0].Hand...)
	all = append(append(all, g.Players[1].Hand...), g.Players[2].Hand...)
	for _, card := range all {
		if seen[card.ID] {
			t.Fatalf("carta repetida %s", card)
		}
		seen[card.ID] = true
	}
	if len(seen) != DeckSize {
		t.Fatalf("hay %d cartas, quería %d", len(seen), DeckSize)
	}
}
