package models

import "github.com/gorilla/websocket"

type Client struct {
	UserID      int
	WebSocketID string
	Conn        *websocket.Conn
	SendChan    chan Message
}
