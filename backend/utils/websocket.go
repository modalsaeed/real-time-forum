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
	Mutex      sync.RWMutex
}

var WebSocketHub = Hub{
	Clients:    make(map[string]*models.Client),
	Register:   make(chan *models.Client),
	Unregister: make(chan *models.Client),
	Broadcast:  make(chan models.Message),
}

func RunHub() {
	for {
		select {
		case client := <-WebSocketHub.Register:
			WebSocketHub.Mutex.Lock()
			WebSocketHub.Clients[client.WebSocketID] = client
			WebSocketHub.Mutex.Unlock()

		case client := <-WebSocketHub.Unregister:
			WebSocketHub.Mutex.Lock()
			if _, ok := WebSocketHub.Clients[client.WebSocketID]; ok {
				delete(WebSocketHub.Clients, client.WebSocketID)
				close(client.SendChan)
			}
			WebSocketHub.Mutex.Unlock()

		case message := <-WebSocketHub.Broadcast:
			WebSocketHub.Mutex.RLock()
			for _, client := range WebSocketHub.Clients {
				select {
				case client.SendChan <- message:
				default:
					close(client.SendChan)
					delete(WebSocketHub.Clients, client.WebSocketID)
				}
			}
			WebSocketHub.Mutex.RUnlock()
		}
	}
}
