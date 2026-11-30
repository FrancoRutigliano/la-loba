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
	MaxScore   = 100 // con 100 o más quedás afuera
	CutBonus   = -30 // premio por el corte exacto
	CutJitter  = 8   // margen al azar del corte online, en cartas
)

// Phase is where the game stands. Turn says whose move it is.
type Phase string

const (
	PhaseCut       Phase = "corte"       // el que corta tiene que cortar
	PhaseDraw      Phase = "robar"       // el del turno roba (o levanta del pozo)
	PhasePlay      Phase = "jugar"       // baja, sopa y termina tirando
	PhaseRoundOver Phase = "fin_mano"    // alguien tapó: se ven los puntos
	PhaseGameOver  Phase = "fin_partida" // queda un solo jugador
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

// PlayKind is the type of a play made during a turn.
type PlayKind string

const (
	PlayPata         PlayKind = "pata"
	PlayEscalera     PlayKind = "escalera"
	PlaySopePata     PlayKind = "sope_pata"
	PlaySopeEscalera PlayKind = "sope_escalera"
)

// Play describes one move.
//   - pata: Cards are the 3 card IDs.
//   - escalera: Cards in order and Start, the value of the first one.
//   - sope_pata: Meld and Cards with the single twin card.
//   - sope_escalera: Meld, and the whole new escalera in Cards and Start
//     (table cards plus the new ones, see Meld.Rearrange).
type Play struct {
	Kind  PlayKind `json:"kind"`
	Cards []int    `json:"cards"`
	Start int      `json:"start,omitempty"`
	Meld  int      `json:"meld,omitempty"`
}

// Game is a whole match, round after round, until one player is left.
type Game struct {
	Players []*Player `json:"players"`
	Dealer  int       `json:"dealer"`
	Turn    int       `json:"turn"`
	Phase   Phase     `json:"phase"`
	Deck    []Card    `json:"-"` // el tope es el último
	Pozo    []Card    `json:"-"` // el tope es el último
	Melds   []*Meld   `json:"melds"`
	Round   int       `json:"round"`
	// Planilla holds what each player scored in each round, cut bonus included.
	Planilla    [][]int    `json:"planilla"`
	LastCut     *CutResult `json:"lastCut,omitempty"`
	RoundWinner int        `json:"roundWinner"` // -1 si nadie tapó
	Winner      int        `json:"winner"`      // -1 hasta que termina

	rng      *rand.Rand
	nextMeld int
}

// New seats the players in playing order, picks a random dealer and waits
// for the cut. The seed makes every shuffle reproducible.
func New(names []string, seed uint64) (*Game, error) {
	if len(names) < MinPlayers || len(names) > MaxPlayers {
		return nil, ErrPlayers
	}
	g := &Game{
		rng:         rand.New(rand.NewPCG(seed, seed^0x9e3779b97f4a7c15)),
		RoundWinner: -1,
		Winner:      -1,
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

// DrawDeck takes the top card of the deck. If the deck ran out, the pozo
// (except its top card) is shuffled into a new deck.
func (g *Game) DrawDeck(player int) error {
	if err := g.checkTurn(player, PhaseDraw); err != nil {
		return err
	}
	if len(g.Deck) == 0 {
		g.refill()
	}
	if len(g.Deck) == 0 {
		// Sin mazo ni pozo para mezclar: la mano se anula y nadie suma.
		g.endRound(-1)
		return nil
	}
	p := g.Players[player]
	p.Hand = append(p.Hand, g.pop())
	g.Phase = PhasePlay
	return nil
}

// TakePozo picks up the top of the pozo instead of drawing. It is only
// allowed together with a play that uses that card; if the play is not
// valid nothing changes.
func (g *Game) TakePozo(player int, pl Play) error {
	if err := g.checkTurn(player, PhaseDraw); err != nil {
		return err
	}
	top, ok := g.PozoTop()
	if !ok {
		return ErrPozoEmpty
	}
	if !slices.Contains(pl.Cards, top.ID) {
		return ErrPozoNotUsed
	}
	p := g.Players[player]
	p.Hand = append(p.Hand, top)
	g.Pozo = g.Pozo[:len(g.Pozo)-1]
	if err := g.apply(player, pl); err != nil {
		p.Hand = p.Hand[:len(p.Hand)-1]
		g.Pozo = append(g.Pozo, top)
		return err
	}
	g.Phase = PhasePlay
	return nil
}

// Play lays down or sopa during the turn, as many times as the player wants.
func (g *Game) Play(player int, pl Play) error {
	if err := g.checkTurn(player, PhasePlay); err != nil {
		return err
	}
	return g.apply(player, pl)
}

// Discard ends the turn. Throwing the last card tapa el pozo and wins the round.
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
	if len(p.Hand) == 0 {
		g.endRound(player)
		return nil
	}
	g.advanceTurn()
	return nil
}

// PassWithoutDiscard is the special rule for tapar: when everything left in
// the hand is a play but laying it down would leave no card to tap, the
// player keeps the cards and passes without discarding. The proof lists those
// plays (patas or escaleras) and must use every card in the hand.
func (g *Game) PassWithoutDiscard(player int, proof []Play) error {
	if err := g.checkTurn(player, PhasePlay); err != nil {
		return err
	}
	hand := g.Players[player].Hand
	used := map[int]bool{}
	for _, pl := range proof {
		cards, err := g.fromHand(player, pl.Cards)
		if err != nil {
			return ErrPassNotAllowed
		}
		for _, c := range cards {
			if used[c.ID] {
				return ErrPassNotAllowed
			}
			used[c.ID] = true
		}
		switch pl.Kind {
		case PlayPata:
			_, err = NewPata(cards)
		case PlayEscalera:
			_, err = NewEscalera(pl.Start, cards)
		default:
			err = ErrBadPlay
		}
		if err != nil {
			return ErrPassNotAllowed
		}
	}
	if len(used) != len(hand) {
		return ErrPassNotAllowed
	}
	g.advanceTurn()
	return nil
}

// NextRound deals again after a round ends. The dealer moves to the next
// player still in the game.
func (g *Game) NextRound() error {
	if g.Phase != PhaseRoundOver {
		return ErrWrongPhase
	}
	g.Dealer = g.nextActive(g.Dealer)
	g.startRound()
	return nil
}

func (g *Game) apply(player int, pl Play) error {
	p := g.Players[player]
	switch pl.Kind {
	case PlayPata, PlayEscalera:
		cards, err := g.fromHand(player, pl.Cards)
		if err != nil {
			return err
		}
		if len(p.Hand)-len(cards) < 1 {
			return ErrNeedTapCard
		}
		var m Meld
		if pl.Kind == PlayPata {
			m, err = NewPata(cards)
		} else {
			m, err = NewEscalera(pl.Start, cards)
		}
		if err != nil {
			return err
		}
		g.nextMeld++
		m.ID, m.Owner = g.nextMeld, player
		g.Melds = append(g.Melds, &m)
		g.removeFromHand(player, pl.Cards)
		return nil

	case PlaySopePata:
		m := g.meld(pl.Meld)
		if m == nil || m.Kind != Pata {
			return ErrMeldNotFound
		}
		if len(pl.Cards) != 1 {
			return ErrSopePataOne
		}
		cards, err := g.fromHand(player, pl.Cards)
		if err != nil {
			return err
		}
		if !m.AcceptsTwin(cards[0]) {
			return ErrNotTwin
		}
		if len(p.Hand) < 2 {
			return ErrNeedTapCard
		}
		// La gemela sopada no queda en la pata: va al pozo.
		g.removeFromHand(player, pl.Cards)
		g.Pozo = append(g.Pozo, cards[0])
		return nil

	case PlaySopeEscalera:
		m := g.meld(pl.Meld)
		if m == nil || m.Kind != Escalera {
			return ErrMeldNotFound
		}
		if hasRepeats(pl.Cards) {
			return ErrRepeatedCard
		}
		onTable := make(map[int]Card, len(m.Cards))
		for _, c := range m.Cards {
			onTable[c.ID] = c
		}
		var addedIDs []int
		for _, id := range pl.Cards {
			if _, ok := onTable[id]; !ok {
				addedIDs = append(addedIDs, id)
			}
		}
		added, err := g.fromHand(player, addedIDs)
		if err != nil {
			return err
		}
		if len(p.Hand)-len(added) < 1 {
			return ErrNeedTapCard
		}
		inHand := make(map[int]Card, len(added))
		for _, c := range added {
			inHand[c.ID] = c
		}
		cards := make([]Card, len(pl.Cards))
		for i, id := range pl.Cards {
			if c, ok := onTable[id]; ok {
				cards[i] = c
			} else {
				cards[i] = inHand[id]
			}
		}
		if err := m.Rearrange(pl.Start, cards, len(added)); err != nil {
			return err
		}
		g.removeFromHand(player, addedIDs)
		return nil
	}
	return ErrBadPlay
}

func (g *Game) startRound() {
	g.Round++
	g.Deck = NewDeck()
	g.rng.Shuffle(len(g.Deck), func(i, j int) { g.Deck[i], g.Deck[j] = g.Deck[j], g.Deck[i] })
	g.Pozo = nil
	g.Melds = nil
	for _, p := range g.Players {
		p.Hand = nil
	}
	g.Planilla = append(g.Planilla, make([]int, len(g.Players)))
	g.LastCut = nil
	g.RoundWinner = -1
	g.Turn = g.Cutter()
	g.Phase = PhaseCut
}

func (g *Game) endRound(winner int) {
	g.RoundWinner = winner
	row := g.Planilla[len(g.Planilla)-1]
	if winner >= 0 {
		for i, p := range g.Players {
			if p.Out || i == winner {
				continue
			}
			pts := HandPoints(p.Hand)
			p.Score += pts
			row[i] += pts
		}
	}
	for _, p := range g.Players {
		if !p.Out && p.Score >= MaxScore {
			p.Out = true
		}
	}
	if g.ActivePlayers() <= 1 {
		g.Phase = PhaseGameOver
		g.Winner = slices.IndexFunc(g.Players, func(p *Player) bool { return !p.Out })
		return
	}
	g.Phase = PhaseRoundOver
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

func (g *Game) refill() {
	if len(g.Pozo) <= 1 {
		return
	}
	top := g.Pozo[len(g.Pozo)-1]
	g.Deck = slices.Clone(g.Pozo[:len(g.Pozo)-1])
	g.rng.Shuffle(len(g.Deck), func(i, j int) { g.Deck[i], g.Deck[j] = g.Deck[j], g.Deck[i] })
	g.Pozo = []Card{top}
}

func (g *Game) meld(id int) *Meld {
	for _, m := range g.Melds {
		if m.ID == id {
			return m
		}
	}
	return nil
}

// fromHand returns the cards with these IDs from the player's hand.
func (g *Game) fromHand(player int, ids []int) ([]Card, error) {
	if hasRepeats(ids) {
		return nil, ErrRepeatedCard
	}
	hand := g.Players[player].Hand
	cards := make([]Card, 0, len(ids))
	for _, id := range ids {
		i := slices.IndexFunc(hand, func(c Card) bool { return c.ID == id })
		if i < 0 {
			return nil, ErrCardNotInHand
		}
		cards = append(cards, hand[i])
	}
	return cards, nil
}

func (g *Game) removeFromHand(player int, ids []int) {
	p := g.Players[player]
	p.Hand = slices.DeleteFunc(p.Hand, func(c Card) bool { return slices.Contains(ids, c.ID) })
}

func hasRepeats(ids []int) bool {
	seen := make(map[int]bool, len(ids))
	for _, id := range ids {
		if seen[id] {
			return true
		}
		seen[id] = true
	}
	return false
}
