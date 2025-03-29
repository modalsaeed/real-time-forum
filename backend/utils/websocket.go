package utils

import (
	"database/sql"
	"log"
	"sync"
	"time"

	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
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

			go func() {
				onlineStatusMsg := models.Message{
					Type:      "status_update",
					Content:   "online",
					SenderID:  client.UserID,
					CreatedAt: time.Now(),
				}
				WebSocketHub.Broadcast <- onlineStatusMsg
			}()

		case client := <-WebSocketHub.Unregister:
			WebSocketHub.Mutex.Lock()
			if _, ok := WebSocketHub.Clients[client.WebSocketID]; ok {
				delete(WebSocketHub.Clients, client.WebSocketID)
				close(client.SendChan)
				client.Conn.Close()
				log.Printf("Client disconnected: UserID=%d, WebSocketID=%s", client.UserID, client.WebSocketID)
				log.Printf("Current connected clients: %d", len(WebSocketHub.Clients))

				go func(userID int) {
					// Only send offline status if this was the last client for this user
					var userStillConnected bool
					WebSocketHub.Mutex.RLock()
					for _, c := range WebSocketHub.Clients {
						if c.UserID == userID {
							userStillConnected = true
							break
						}
					}
					WebSocketHub.Mutex.RUnlock()

					if !userStillConnected {
						offlineStatusMsg := models.Message{
							Type:      "status_update",
							Content:   "offline",
							SenderID:  userID,
							CreatedAt: time.Now(),
						}
						WebSocketHub.Broadcast <- offlineStatusMsg
					}
				}(client.UserID)
			}
			WebSocketHub.Mutex.Unlock()

		case message := <-WebSocketHub.Broadcast:
			// log.Printf("Broadcasting message of type: %s from user %d to user %d",
			// 	message.Type, message.SenderID, message.ReceiverID)

			WebSocketHub.Mutex.RLock()

			switch message.Type {
			case "chat":
				for _, client := range WebSocketHub.Clients {
					if client.UserID == message.ReceiverID || client.UserID == message.SenderID {
						select {
						case client.SendChan <- message:
							// Message sent successfully
						case <-time.After(100 * time.Millisecond):
							// Sending timed out, close the client connection
							close(client.SendChan)
							delete(WebSocketHub.Clients, client.WebSocketID)
						}
					}
				}
			case "typing_start", "typing_end":
				for _, client := range WebSocketHub.Clients {
					if client.UserID == message.ReceiverID {
						select {
						case client.SendChan <- message:
							// Message sent successfully
						case <-time.After(100 * time.Millisecond):
							// Sending timed out, close the client connection
							close(client.SendChan)
							delete(WebSocketHub.Clients, client.WebSocketID)
						}
					}
				}
			case "status_update":
				for _, client := range WebSocketHub.Clients {
					select {
					case client.SendChan <- message:
						// Message sent successfully
					case <-time.After(100 * time.Millisecond):
						// Sending timed out, close the client connection
						close(client.SendChan)
						delete(WebSocketHub.Clients, client.WebSocketID)
					}
				}
			case "messages_read":
				// Forward read notifications to the sender of the original messages
				for _, client := range WebSocketHub.Clients {
					if client.UserID == message.ReceiverID {
						select {
						case client.SendChan <- message:
							// Message sent successfully
						case <-time.After(100 * time.Millisecond):
							// Sending timed out, close the client connection
							close(client.SendChan)
							delete(WebSocketHub.Clients, client.WebSocketID)
						}
					}
				}
			}

			WebSocketHub.Mutex.RUnlock()

		}
	}
}

func GetOnlineUsers(db *sql.DB) ([]models.UserStatus, error) {
	allUsers, err := queries.GetAllUsers(db)
	if err != nil {
		return nil, err
	}

	WebSocketHub.Mutex.RLock()
	onlineUserMap := make(map[int]bool)
	for _, client := range WebSocketHub.Clients {
		onlineUserMap[client.UserID] = true
	}
	WebSocketHub.Mutex.RUnlock()

	var userStatusList []models.UserStatus
	for _, user := range allUsers {
		status := "offline"
		if onlineUserMap[user.ID] {
			status = "online"
		}

		userStatusList = append(userStatusList, models.UserStatus{
			User:   user,
			Status: status,
		})
	}

	return userStatusList, nil
}

func UnregisterClientByUserID(userID int) {
	var clientsToUnregister []*models.Client

	WebSocketHub.Mutex.Lock()
	for _, client := range WebSocketHub.Clients {
		if client.UserID == userID {
			clientsToUnregister = append(clientsToUnregister, client)
		}
	}
	WebSocketHub.Mutex.Unlock()

	// Unregister outside the lock to avoid deadlocks
	for _, client := range clientsToUnregister {
		log.Printf("Unregistering previous connection for user %d (WebSocketID: %s)", userID, client.WebSocketID)
		WebSocketHub.Unregister <- client
	}
}
