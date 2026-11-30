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

func TestCutExact(t *testing.T) {
	exact, normal := 0, 0
	for seed := uint64(1); seed <= 400; seed++ {
		g, _ := New([]string{"Ana", "Beto", "Caro"}, seed)
		cutter := g.Cutter()
		res, err := g.Cut(cutter, 28.0/DeckSize) // apunta justo a 9×3+1
		if err != nil {
			t.Fatal(err)
		}
		want := 0
		if res.Exact {
			exact++
			want = CutBonus
			if res.Size != 28 {
				t.Fatalf("corte exacto con %d cartas", res.Size)
			}
		} else {
			normal++
		}
		if g.Players[cutter].Score != want || g.Planilla[0][cutter] != want {
			t.Fatalf("puntaje %d, planilla %d, quería %d", g.Players[cutter].Score, g.Planilla[0][cutter], want)
		}
	}
	// Apuntando al número justo, el margen al azar lo deja en ~1 de cada 17.
	if exact == 0 || normal == 0 || exact > normal/4 {
		t.Fatalf("exactos %d, normales %d: el margen al azar no está funcionando", exact, normal)
	}
}

func TestTurnOrder(t *testing.T) {
	g := table(t, "2♣ 3♣ 4♣", "9♦", "5♠ 6♠", "5♥ 6♥", "5♦ 6♦")
	wantErr(t, g.DrawDeck(1), ErrNotYourTurn)
	wantErr(t, g.Discard(0, c("5♠").ID), ErrWrongPhase) // primero se roba
	wantErr(t, g.DrawDeck(0), nil)
	wantErr(t, g.DrawDeck(0), ErrWrongPhase)
	wantErr(t, g.Discard(0, c("5♠").ID), nil)
	if g.Turn != 1 || g.Phase != PhaseDraw {
		t.Fatalf("turno %d fase %s", g.Turn, g.Phase)
	}
	if top, _ := g.PozoTop(); top != c("5♠") {
		t.Fatalf("pozo = %s", top)
	}
}

func TestLayAndKeepTapCard(t *testing.T) {
	g := table(t, "2♣", "9♦", "K♠ K♥ K♦ 4♠", "5♥ 6♥")
	g.DrawDeck(0)
	wantErr(t, g.Play(0, Play{Kind: PlayPata, Cards: ids("K♠ K♥ K♦")}), nil)
	if len(g.Melds) != 1 || g.Melds[0].Owner != 0 || len(g.Players[0].Hand) != 2 {
		t.Fatalf("mesa %d, mano %s", len(g.Melds), handString(g.Players[0].Hand))
	}
	// Bajar todo lo que queda la dejaría sin carta para tapar.
	g2 := table(t, "", "", "7♠ 7♥ 7♦", "5♥ 6♥")
	g2.Phase = PhasePlay
	wantErr(t, g2.Play(0, Play{Kind: PlayPata, Cards: ids("7♠ 7♥ 7♦")}), ErrNeedTapCard)
}

func TestTakePozo(t *testing.T) {
	g := table(t, "2♣", "9♦ K♣", "K♠ K♥ 4♠", "5♥ 6♥")
	// Levantar sin usarla no se puede.
	wantErr(t, g.TakePozo(0, Play{Kind: PlayPata, Cards: ids("K♠ K♥ 4♠")}), ErrPozoNotUsed)
	// Una jugada inválida con la del pozo no cambia nada.
	wantErr(t, g.TakePozo(0, Play{Kind: PlayEscalera, Start: 11, Cards: ids("K♣ K♠ K♥")}), ErrEscaleraSeq)
	if top, _ := g.PozoTop(); top != c("K♣") || len(g.Players[0].Hand) != 3 || g.Phase != PhaseDraw {
		t.Fatal("la jugada rechazada tocó el pozo o la mano")
	}
	wantErr(t, g.TakePozo(0, Play{Kind: PlayPata, Cards: ids("K♠ K♥ K♣")}), nil)
	if g.Phase != PhasePlay || handString(g.Players[0].Hand) != "4♠" {
		t.Fatalf("fase %s mano %s", g.Phase, handString(g.Players[0].Hand))
	}
	if top, _ := g.PozoTop(); top != c("9♦") {
		t.Fatalf("pozo = %s", top)
	}
}

func TestSopePata(t *testing.T) {
	// Ejemplo de REGLAS: tenés 7, robás (8), sopás (7), tirás (6).
	g := table(t, "2♣", "9♦", "K♥' 3♠ 4♠ 5♠ 6♠ 8♣ 9♣", "K♠ K♥ K♦ 5♥")
	pata := lay(g, 1, ok(NewPata(cs("K♠ K♥ K♦"))))
	g.DrawDeck(0)
	wantErr(t, g.Play(0, Play{Kind: PlaySopePata, Meld: pata, Cards: ids("3♠")}), ErrNotTwin)
	wantErr(t, g.Play(0, Play{Kind: PlaySopePata, Meld: pata, Cards: ids("K♥'")}), nil)
	if len(g.Players[0].Hand) != 7 || len(g.meld(pata).Cards) != 3 {
		t.Fatalf("mano %d, pata %d", len(g.Players[0].Hand), len(g.meld(pata).Cards))
	}
	if top, _ := g.PozoTop(); top != c("K♥'") {
		t.Fatalf("la gemela tendría que ir al pozo, el pozo tiene %s", top)
	}
	wantErr(t, g.Discard(0, c("9♣").ID), nil)
	if len(g.Players[0].Hand) != 6 {
		t.Fatalf("mano %d, quería 6", len(g.Players[0].Hand))
	}
}

func TestSopeEscaleraAjena(t *testing.T) {
	// Se puede sopar en lo de otro aunque vos no hayas bajado nada.
	g := table(t, "2♣", "9♦", "5♥ 6♥ 7♥ 9♠", "Q♣")
	esc := lay(g, 1, ok(NewEscalera(1, cs("A♥ 2♥ 3♥ JK1"))))
	g.DrawDeck(0)
	wantErr(t, g.Play(0, Play{Kind: PlaySopeEscalera, Meld: esc, Start: 1, Cards: ids("A♥ 2♥ 3♥ JK1 5♥ 6♥ 7♥")}), nil)
	m := g.meld(esc)
	if len(m.Cards) != 7 || !m.JokerLocked(3) {
		t.Fatalf("escalera %s", handString(m.Cards))
	}
	if handString(g.Players[0].Hand) != "9♠ 2♣" {
		t.Fatalf("mano %s", handString(g.Players[0].Hand))
	}
	// Una carta de la mesa no se puede traer de la mano de otro ni repetir.
	wantErr(t, g.Play(0, Play{Kind: PlaySopeEscalera, Meld: esc, Start: 1, Cards: ids("A♥ 2♥ 3♥ JK1 5♥ 6♥ 7♥ 8♥")}), ErrCardNotInHand)
	wantErr(t, g.Play(0, Play{Kind: PlaySopeEscalera, Meld: esc, Start: 1, Cards: ids("A♥ A♥ 3♥ JK1 5♥ 6♥ 7♥")}), ErrRepeatedCard)
}

func TestTaparYPuntaje(t *testing.T) {
	g := table(t, "2♣", "9♦", "5♠", "A♥ K♠ JK1", "2♣ 3♣")
	g.Phase = PhasePlay
	wantErr(t, g.Discard(0, c("5♠").ID), nil)
	if g.Phase != PhaseRoundOver || g.RoundWinner != 0 {
		t.Fatalf("fase %s, ganó %d", g.Phase, g.RoundWinner)
	}
	want := []int{0, 42, 5}
	for i, p := range g.Players {
		if p.Score != want[i] || g.Planilla[0][i] != want[i] {
			t.Fatalf("jugador %d: %d puntos (planilla %d), quería %d", i, p.Score, g.Planilla[0][i], want[i])
		}
	}
}

func TestEliminacion(t *testing.T) {
	g := table(t, "2♣", "9♦", "5♠", "A♥ K♠ JK1", "2♣ 3♣")
	g.Players[1].Score = 60 // + 42 = 102: queda afuera
	g.Phase = PhasePlay
	g.Discard(0, c("5♠").ID)
	if !g.Players[1].Out || g.Phase != PhaseRoundOver {
		t.Fatalf("out %v fase %s", g.Players[1].Out, g.Phase)
	}
	old := g.Dealer // el 2
	wantErr(t, g.NextRound(), nil)
	if g.Dealer != 0 || g.Cutter() != 2 {
		t.Fatalf("repartía %d, ahora reparte %d y corta %d", old, g.Dealer, g.Cutter())
	}
	if _, err := g.Cut(2, 0.5); err != nil {
		t.Fatal(err)
	}
	if len(g.Players[1].Hand) != 0 || len(g.Players[0].Hand) != HandSize {
		t.Fatal("el eliminado no recibe cartas")
	}
}

func TestFinDePartida(t *testing.T) {
	g := table(t, "2♣", "9♦", "5♠", "A♥ K♠ JK1")
	g.Players[1].Score = 58 // 58 + 42 = 100: con 100 ya perdés
	g.Phase = PhasePlay
	g.Discard(0, c("5♠").ID)
	if g.Phase != PhaseGameOver || g.Winner != 0 {
		t.Fatalf("fase %s ganador %d", g.Phase, g.Winner)
	}
	wantErr(t, g.NextRound(), ErrWrongPhase)
}

func TestPasarSinTirar(t *testing.T) {
	g := table(t, "2♣", "9♦", "7♠ 7♥ 7♦", "5♥ 6♥")
	g.Phase = PhasePlay
	wantErr(t, g.PassWithoutDiscard(0, []Play{{Kind: PlayPata, Cards: ids("7♠ 7♥")}}), ErrPassNotAllowed)
	wantErr(t, g.PassWithoutDiscard(0, []Play{{Kind: PlayEscalera, Start: 7, Cards: ids("7♠ 7♥ 7♦")}}), ErrPassNotAllowed)
	wantErr(t, g.PassWithoutDiscard(0, []Play{{Kind: PlayPata, Cards: ids("7♠ 7♥ 7♦")}}), nil)
	if g.Turn != 1 || len(g.Players[0].Hand) != 3 {
		t.Fatalf("turno %d, mano %d", g.Turn, len(g.Players[0].Hand))
	}
	// En el turno siguiente roba, baja la pata y tapa con la que robó.
	g.Turn, g.Phase = 0, PhaseDraw
	g.DrawDeck(0)
	wantErr(t, g.Play(0, Play{Kind: PlayPata, Cards: ids("7♠ 7♥ 7♦")}), nil)
	wantErr(t, g.Discard(0, c("2♣").ID), nil)
	if g.RoundWinner != 0 {
		t.Fatal("tendría que haber tapado")
	}
}

func TestMazoAgotado(t *testing.T) {
	g := table(t, "", "2♠ 3♠ 4♠", "5♥", "6♥")
	wantErr(t, g.DrawDeck(0), nil)
	if top, _ := g.PozoTop(); len(g.Pozo) != 1 || top != c("4♠") {
		t.Fatalf("el pozo tendría que quedar solo con 4♠: %s", handString(g.Pozo))
	}
	if len(g.Deck) != 1 || len(g.Players[0].Hand) != 2 {
		t.Fatalf("mazo %d, mano %d", len(g.Deck), len(g.Players[0].Hand))
	}
}

func TestLevantarGemelaYSoparla(t *testing.T) {
	// Vale levantar del pozo la gemela de una pata y soparla: vuelve al pozo.
	g := table(t, "2♣", "9♦ K♥'", "3♠ 4♠", "K♠ K♥ K♦ 5♥")
	pata := lay(g, 1, ok(NewPata(cs("K♠ K♥ K♦"))))
	wantErr(t, g.TakePozo(0, Play{Kind: PlaySopePata, Meld: pata, Cards: ids("K♥'")}), nil)
	if top, _ := g.PozoTop(); top != c("K♥'") || len(g.Pozo) != 2 {
		t.Fatalf("pozo %s", handString(g.Pozo))
	}
	if g.Phase != PhasePlay || len(g.Players[0].Hand) != 2 || len(g.Deck) != 1 {
		t.Fatalf("fase %s, mano %d, mazo %d", g.Phase, len(g.Players[0].Hand), len(g.Deck))
	}
}
