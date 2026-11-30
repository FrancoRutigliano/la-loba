package game

import "errors"

// Every rejection carries a message in Spanish that the client can show as is.
var (
	ErrPlayers        = errors.New("La mesa es de 2 a 6 jugadores.")
	ErrNotYourTurn    = errors.New("No es tu turno.")
	ErrWrongPhase     = errors.New("Ahora no podés hacer eso.")
	ErrNotCutter      = errors.New("Corta el de la derecha del que reparte.")
	ErrCardNotInHand  = errors.New("Esa carta no está en tu mano.")
	ErrRepeatedCard   = errors.New("Usaste la misma carta dos veces.")
	ErrNeedTapCard    = errors.New("Te quedarías sin carta para tapar el pozo.")
	ErrPozoEmpty      = errors.New("El pozo está vacío.")
	ErrPozoNotUsed    = errors.New("La carta del pozo solo se levanta si la usás en esa jugada.")
	ErrBadPlay        = errors.New("Esa jugada no existe.")
	ErrMeldNotFound   = errors.New("Esa jugada no está en la mesa.")
	ErrPassNotAllowed = errors.New("Solo podés pasar sin tirar si toda tu mano es jugada.")

	ErrPataSize    = errors.New("Una pata son 3 cartas.")
	ErrPataJoker   = errors.New("El joker no va en las patas.")
	ErrPataRank    = errors.New("Las cartas de una pata tienen que ser del mismo número.")
	ErrPataSuits   = errors.New("Las cartas de una pata tienen que ser de distinto palo.")
	ErrNotTwin     = errors.New("En una pata solo se sopa la gemela de una de sus cartas.")
	ErrSopePataOne = errors.New("En una pata se sopa de a una carta.")

	ErrEscaleraShort  = errors.New("Una escalera tiene al menos 3 cartas.")
	ErrEscaleraSuit   = errors.New("La escalera tiene que ser toda del mismo palo.")
	ErrEscaleraSeq    = errors.New("Las cartas de la escalera no van seguidas.")
	ErrEscaleraRange  = errors.New("La escalera va del As (1) al As (14), sin dar la vuelta.")
	ErrAceMiddle      = errors.New("El As solo va en las puntas de la escalera.")
	ErrJokersTogether = errors.New("No puede haber dos jokers seguidos.")
	ErrFewRealCards   = errors.New("Una escalera necesita al menos 2 cartas reales.")
	ErrLockedJoker    = errors.New("Ese joker está encerrado y no se mueve más.")
	ErrTableCards     = errors.New("Las cartas de la mesa no se sacan ni se cambian de lugar.")
	ErrNothingChanged = errors.New("La escalera quedó igual.")
)
