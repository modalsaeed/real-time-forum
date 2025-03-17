package controllers

import (
	"database/sql"
	"log"
	"net/http"
	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

func WebSocketHandler(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocketHandler: Failed to upgrade connection: %v", err)
		http.Error(w, "Failed to upgrade connection: "+err.Error(), http.StatusInternalServerError)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("WebSocketHandler: Failed to get user id: %v", err)
		http.Error(w, "Failed to get user id: "+err.Error(), http.StatusInternalServerError)
		return
	}

	sessionID, err := middleware.GetSessionIDFromCookie(r)
	if err != nil {
		log.Printf("WebSocketHandler: Failed to get session id: %v", err)
		http.Error(w, "Failed to get session id: "+err.Error(), http.StatusInternalServerError)
		return
	}

	websocketID := uuid.New().String()

	client := &models.Client{
		UserID:      userID,
		WebSocketID: websocketID,
		Conn:        conn,
		SendChan:    make(chan models.Message),
	}

	err = queries.UpdateSessionWebSocket(db, sessionID, websocketID)
	if err != nil {
		log.Printf("WebSocketHandler: Failed to update session websocket: %v", err)
		http.Error(w, "Failed to update session websocket: "+err.Error(), http.StatusInternalServerError)
		return
	}

	utils.WebSocketHub.Register <- client

	log.Printf("User %d New WebSocket connection established: %s \n", userID, websocketID)

	go handleMessages(client, db)
	go writeMessages(client, db)

}

func handleMessages(client *models.Client, db *sql.DB) {
	defer func() {
		utils.WebSocketHub.Unregister <- client
		client.Conn.Close()
	}()

	for {
		var msg models.Message
		err := client.Conn.ReadJSON(&msg)
		if err != nil {
			break
		}

		log.Println(msg)

		dbMessage, err := queries.CreateMessage(db, msg.SenderID, msg.ReceiverID, msg.Content, msg.Type)
		if err != nil {
			log.Printf("handleMessages: Failed to create message: %v", err)
			continue
		}

		utils.WebSocketHub.Broadcast <- *dbMessage
	}
}

func writeMessages(client *models.Client, db *sql.DB) {
	for msg := range client.SendChan {
		err := client.Conn.WriteJSON(msg)
		if err != nil {
			log.Printf("writeMessages: Error writing JSON message: %v", err)
			break
		}

	}
	client.Conn.Close()
}
