package game

import "errors"

// Every rejection carries a message in Spanish that the client can show as is.
var (
	ErrPataSize  = errors.New("Una pata son 3 cartas.")
	ErrPataJoker = errors.New("El joker no va en las patas.")
	ErrPataRank  = errors.New("Las cartas de una pata tienen que ser del mismo número.")
	ErrPataSuits = errors.New("Las cartas de una pata tienen que ser de distinto palo.")
)
