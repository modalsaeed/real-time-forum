package models

import "github.com/gorilla/websocket"

type client struct {
	UserID   int
	Conn     *websocket.Conn
	SendChan chan message
}
