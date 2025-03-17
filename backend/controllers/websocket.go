package controllers

import (
	"database/sql"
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
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to upgrade connection: "+err.Error())
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user id: "+err.Error())
		return
	}

	sessionID, err := middleware.GetSessionIDFromCookie(r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get session id: "+err.Error())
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
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to update session websocket: "+err.Error())
		return
	}

	utils.WebSocketHub.Register <- client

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

		dbMessage, err := queries.CreateMessage(db, msg.SenderID, msg.ReceiverID, msg.Content, msg.Type)
		if err != nil {
			continue
		}

		utils.WebSocketHub.Broadcast <- *dbMessage
	}
}

func writeMessages(client *models.Client, db *sql.DB) {
	for msg := range client.SendChan {
		err := client.Conn.WriteJSON(msg)
		if err != nil {
			break
		}
	}
	client.Conn.Close()
}
