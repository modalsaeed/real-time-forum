package utils

import (
	"sync"

	"real-time-forum/backend/database/models"
)

type Hub struct {
	Clients    map[string]*models.Client
	Register   chan *models.Client
	Unregister chan *models.Client
	Broadcast  chan models.Message
	Mutext     sync.RWMutex
}

var WebSocketHub = Hub{
	Clients:    make(map[string]*models.Client),
	Register:   make(chan *models.Client),
	Unregister: make(chan *models.Client),
	Broadcast:  make(chan models.Message),
}
