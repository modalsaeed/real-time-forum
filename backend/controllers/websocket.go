package controllers

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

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

	// Check for existing connections for this user and disconnect them
	utils.UnregisterClientByUserID(userID)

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

	// Now register the new connection
	utils.WebSocketHub.Register <- client

	go func() {
		// Wait a short time to ensure client is registered
		time.Sleep(100 * time.Millisecond)

		// Add this to WebSocketHandler after registering the client
		log.Printf("Client connected: UserID=%d, WebSocketID=%s", client.UserID, client.WebSocketID)
		utils.WebSocketHub.Mutex.RLock()
		log.Printf("Current connected clients: %d", len(utils.WebSocketHub.Clients))
		utils.WebSocketHub.Mutex.RUnlock()

		userStatusList, err := utils.GetOnlineUsers(db)
		if err == nil {
			userListData, err := json.Marshal(userStatusList)
			if err == nil {
				userListMsg := models.Message{
					Type:       "user_list_response",
					Content:    string(userListData),
					ReceiverID: client.UserID,
					CreatedAt:  time.Now(),
				}
				client.SendChan <- userListMsg
			}
		}
	}()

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

		if msg.SenderID != client.UserID && msg.SenderID != 0 {
			log.Printf("Attempted message spoofing: Client UserID=%d tried to send as UserID=%d",
				client.UserID, msg.SenderID)

			// Override the sender_id with the authenticated user's ID
			msg.SenderID = client.UserID
		}

		switch msg.Type {
		case "chat":
			receiverExists, err := queries.UserExists(db, msg.ReceiverID)
			if err != nil || !receiverExists {
				log.Printf("Invalid receiver ID: %d", msg.ReceiverID)
				continue
			}

			// log.Printf("Received chat message from user %d to user %d: %s",
			// 	msg.SenderID, msg.ReceiverID, msg.Content)

			dbMessage, err := queries.CreateMessage(db, msg.SenderID, msg.ReceiverID, msg.Content, msg.Type)
			if err != nil {
				continue
			}

			// log.Printf("Message saved to database with ID: %d", dbMessage.ID)
			utils.WebSocketHub.Broadcast <- *dbMessage

		case "typing_start", "typing_end":
			msg.CreatedAt = time.Now()
			utils.WebSocketHub.Broadcast <- msg

		case "user_list_request":
			userStatusList, err := utils.GetOnlineUsers(db)
			if err != nil {
				errorMsg := models.Message{
					Type:       "error",
					Content:    "Failed to get online users" + err.Error(),
					ReceiverID: client.UserID,
					CreatedAt:  time.Now(),
				}
				client.SendChan <- errorMsg
				continue
			}

			userListData, err := json.Marshal(userStatusList)
			if err != nil {
				continue
			}

			userListMsg := models.Message{
				Type:       "user_list_response",
				Content:    string(userListData),
				ReceiverID: client.UserID,
				CreatedAt:  time.Now(),
			}

			client.SendChan <- userListMsg

		case "enter_chat":
			var chatRequest struct {
				OtherUserID int `json:"other_user_id"`
			}

			if err := json.Unmarshal([]byte(msg.Content), &chatRequest); err != nil {
				continue
			}

			// Notify that the user has entered a chat - this can trigger UI updates
			// but the actual message loading will happen via HTTP
			enterChatNotification := models.Message{
				Type:       "chat_entered",
				SenderID:   client.UserID,
				ReceiverID: chatRequest.OtherUserID,
				CreatedAt:  time.Now(),
			}

			utils.WebSocketHub.Broadcast <- enterChatNotification
		}
	}
}

func writeMessages(client *models.Client, db *sql.DB) {
	for msg := range client.SendChan {
		err := client.Conn.WriteJSON(msg)
		if err != nil {
			break
		}

		if msg.Type == "chat" && msg.ReceiverID == client.UserID && msg.ID > 0 {
			go queries.MarkMessageAsRead(db, msg.ID)
		}
	}
	client.Conn.Close()
}

func GetMessageHistory(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Authentication required")
		return
	}

	otherUserIDStr := r.URL.Query().Get("otherUserId")
	pageStr := r.URL.Query().Get("page")
	otherUserID, err := strconv.Atoi(otherUserIDStr)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid user ID")
		return
	}

	page := 1 // Default to page 1
	if pageStr != "" {
		page, err = strconv.Atoi(pageStr)
		if err != nil || page < 1 {
			page = 1
		}
	}

	pageSize := 10

	userExists, err := queries.UserExists(db, otherUserID)
	if err != nil || !userExists {
		utils.RespondWithError(w, http.StatusBadRequest, "User not found")
		return
	}

	// Get total message count for pagination metadata
	totalMessages, err := queries.GetTotalMessageCount(db, userID, otherUserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to retrieve message count: "+err.Error())
		return
	}

	messages, err := queries.GetMessages(db, userID, otherUserID, pageSize, page)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to retrieve messages: "+err.Error())
		return
	}

	for _, message := range messages {
		if message.ReceiverID == userID && !message.IsRead {
			go queries.MarkMessageAsRead(db, message.ID)
			// Update IsRead status for the response
			message.IsRead = true
		}
	}

	go sendReadNotification(userID, otherUserID)

	// Create response with pagination metadata
	response := map[string]interface{}{
		"messages": messages,
		"pagination": map[string]interface{}{
			"currentPage": page,
			"pageSize":    pageSize,
			"totalItems":  totalMessages,
			"totalPages":  (totalMessages + pageSize - 1) / pageSize, // Ceiling division
			"hasMore":     (page * pageSize) < totalMessages,
		},
	}

	utils.RespondWithJSON(w, http.StatusOK, response)
}

func sendReadNotification(readerID, senderID int) {
	readNotification := models.Message{
		Type:       "messages_read",
		SenderID:   readerID, // Who read the message
		ReceiverID: senderID, // Who sent the original messages
		Content:    "",
		CreatedAt:  time.Now(),
	}

	utils.WebSocketHub.Broadcast <- readNotification
}

func MarkMessagesAsRead(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	// Only allow POST requests
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	// Verify user is authenticated
	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Authentication required")
		return
	}

	// Get the sender whose messages should be marked as read
	senderIDStr := r.URL.Query().Get("senderId")
	senderID, err := strconv.Atoi(senderIDStr)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid sender ID")
		return
	}

	// Mark all unread messages from this sender as read
	err = queries.MarkMessagesAsReadBySender(db, userID, senderID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to mark messages as read: "+err.Error())
		return
	}

	// Send notification via WebSocket
	go sendReadNotification(userID, senderID)

	utils.RespondWithJSON(w, http.StatusOK, map[string]string{"status": "success"})
}
