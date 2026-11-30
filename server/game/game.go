package game

import (
	"math"
	"math/rand/v2"
	"slices"
)

const (
	MinPlayers = 2
	MaxPlayers = 6
	HandSize   = 9
	CutBonus   = -30 // premio por el corte exacto
	CutJitter  = 8   // margen al azar del corte online, en cartas
)

// Phase is where the game stands. Turn says whose move it is.
type Phase string

const (
	PhaseCut  Phase = "corte" // el que corta tiene que cortar
	PhaseDraw Phase = "robar" // el del turno roba (o levanta del pozo)
	PhasePlay Phase = "jugar" // baja, sopa y termina tirando
)

// Player is one seat at the table. Seats are in playing order, which goes
// against the clock; the seat after the dealer is the one on their right.
type Player struct {
	Name  string `json:"name"`
	Hand  []Card `json:"-"`
	Score int    `json:"score"`
	Out   bool   `json:"out"`
}

// CutResult tells what happened at the cut.
type CutResult struct {
	Player int  `json:"player"`
	Size   int  `json:"size"`
	Exact  bool `json:"exact"`
}

// Game is a whole match, round after round, until one player is left.
type Game struct {
	Players []*Player `json:"players"`
	Dealer  int       `json:"dealer"`
	Turn    int       `json:"turn"`
	Phase   Phase     `json:"phase"`
	Deck    []Card    `json:"-"` // el tope es el último
	Pozo    []Card    `json:"-"` // el tope es el último
	Round   int       `json:"round"`
	// Planilla holds what each player scored in each round, cut bonus included.
	Planilla [][]int    `json:"planilla"`
	LastCut  *CutResult `json:"lastCut,omitempty"`

	rng *rand.Rand
}

// New seats the players in playing order, picks a random dealer and waits
// for the cut. The seed makes every shuffle reproducible.
func New(names []string, seed uint64) (*Game, error) {
	if len(names) < MinPlayers || len(names) > MaxPlayers {
		return nil, ErrPlayers
	}
	g := &Game{
		rng: rand.New(rand.NewPCG(seed, seed^0x9e3779b97f4a7c15)),
	}
	for _, n := range names {
		g.Players = append(g.Players, &Player{Name: n})
	}
	g.Dealer = g.rng.IntN(len(names))
	g.startRound()
	return g, nil
}

// Cutter is the player on the dealer's right, who cuts and plays first.
func (g *Game) Cutter() int { return g.nextActive(g.Dealer) }

// ActivePlayers counts players still in the game.
func (g *Game) ActivePlayers() int {
	n := 0
	for _, p := range g.Players {
		if !p.Out {
			n++
		}
	}
	return n
}

// PozoTop is the card on top of the discard pile, if any.
func (g *Game) PozoTop() (Card, bool) {
	if len(g.Pozo) == 0 {
		return Card{}, false
	}
	return g.Pozo[len(g.Pozo)-1], true
}

// Cut takes the cutter's chosen point (0 = top, 1 = bottom), adds the random
// margin and deals. Cutting exactly 9 per player plus 1 earns −30 points.
func (g *Game) Cut(player int, pos float64) (CutResult, error) {
	if g.Phase != PhaseCut {
		return CutResult{}, ErrWrongPhase
	}
	if player != g.Cutter() {
		return CutResult{}, ErrNotCutter
	}
	n := len(g.Deck)
	pos = math.Max(0, math.Min(1, pos))
	size := int(math.Round(pos*float64(n))) + g.rng.IntN(2*CutJitter+1) - CutJitter
	size = max(1, min(n-1, size))

	res := CutResult{Player: player, Size: size, Exact: size == HandSize*g.ActivePlayers()+1}
	g.Deck = append(slices.Clone(g.Deck[size:]), g.Deck[:size]...)
	if res.Exact {
		g.Players[player].Score += CutBonus
		g.Planilla[len(g.Planilla)-1][player] += CutBonus
	}

	for range HandSize {
		i := player
		for range g.ActivePlayers() {
			g.Players[i].Hand = append(g.Players[i].Hand, g.pop())
			i = g.nextActive(i)
		}
	}
	g.Pozo = []Card{g.pop()}
	g.Turn = player
	g.Phase = PhaseDraw
	g.LastCut = &res
	return res, nil
}

// DrawDeck takes the top card of the deck.
func (g *Game) DrawDeck(player int) error {
	if err := g.checkTurn(player, PhaseDraw); err != nil {
		return err
	}
	p := g.Players[player]
	p.Hand = append(p.Hand, g.pop())
	g.Phase = PhasePlay
	return nil
}

// Discard throws a card to the pozo and ends the turn.
func (g *Game) Discard(player, cardID int) error {
	if err := g.checkTurn(player, PhasePlay); err != nil {
		return err
	}
	p := g.Players[player]
	i := slices.IndexFunc(p.Hand, func(c Card) bool { return c.ID == cardID })
	if i < 0 {
		return ErrCardNotInHand
	}
	g.Pozo = append(g.Pozo, p.Hand[i])
	p.Hand = slices.Delete(p.Hand, i, i+1)
	g.advanceTurn()
	return nil
}

func (g *Game) startRound() {
	g.Round++
	g.Deck = NewDeck()
	g.rng.Shuffle(len(g.Deck), func(i, j int) { g.Deck[i], g.Deck[j] = g.Deck[j], g.Deck[i] })
	g.Pozo = nil
	for _, p := range g.Players {
		p.Hand = nil
	}
	g.Planilla = append(g.Planilla, make([]int, len(g.Players)))
	g.LastCut = nil
	g.Turn = g.Cutter()
	g.Phase = PhaseCut
}

func (g *Game) checkTurn(player int, phase Phase) error {
	if player != g.Turn {
		return ErrNotYourTurn
	}
	if g.Phase != phase {
		return ErrWrongPhase
	}
	return nil
}

func (g *Game) advanceTurn() {
	g.Turn = g.nextActive(g.Turn)
	g.Phase = PhaseDraw
}

func (g *Game) nextActive(i int) int {
	n := len(g.Players)
	for k := 1; k <= n; k++ {
		if j := (i + k) % n; !g.Players[j].Out {
			return j
		}
	}
	return i
}

func (g *Game) pop() Card {
	c := g.Deck[len(g.Deck)-1]
	g.Deck = g.Deck[:len(g.Deck)-1]
	return c
}
