// Package protocol defines the messages exchanged between the browser and the
// server. TypeScript types are generated from this package with tygo
// (`make types`), so edit here and never by hand in web/src/protocol.
package protocol

// Envelope wraps every WebSocket message in both directions.
type Envelope struct {
	// Type names the message, e.g. "crear_mesa" or "estado".
	Type string `json:"type"`
	// Data carries the message body; its shape depends on Type.
	Data any `json:"data,omitempty" tstype:"unknown"`
}

// ErrorMsg is sent when the server rejects an action.
type ErrorMsg struct {
	// Message explains in Spanish why the action was rejected.
	Message string `json:"message"`
}
