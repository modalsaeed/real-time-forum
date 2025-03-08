package models

import "time"

type Session struct {
	ID           string    `json:"id"`
	UserID       int       `json:"user_id"`
	WebsocketID  string    `json:"websocket_id,omitempty"`
	LastActivity time.Time `json:"last_activity"`
	ExpiresAt    time.Time `json:"expires_at"`
}
