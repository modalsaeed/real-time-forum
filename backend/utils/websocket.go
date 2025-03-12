package utils

import (
	"sync"

	"real-time-forum/backend/database/models"
)

type Hub struct {
	Clients map[string]*models.Client
	Mutext  sync.RWMutex
}

var WebSocketHub = Hub{
	Clients: make(map[string]*models.Client),
}
