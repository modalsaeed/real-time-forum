package queries

import (
	"database/sql"
	"time"

	"real-time-forum/backend/database/models"
)

func CreateMessage(db *sql.DB, senderID, receiverID int, content, messageType string) (*models.Message, error) {
	query := `INSERT INTO private_messages (sender_id, receiver_id, content, type) VALUES (?,?,?,?)`
	result, err := db.Exec(query, senderID, receiverID, content, messageType)
	if err != nil {
		return nil, err
	}

	id, err := result.LastInsertId()
	if err != nil {
		return nil, err
	}

	return &models.Message{
		ID:         int(id),
		SenderID:   senderID,
		ReceiverID: receiverID,
		Content:    content,
		CreatedAt:  time.Now(),
		IsRead:     false,
		Type:       messageType,
	}, nil
}

func GetMessages(db *sql.DB, UserID1, UserID2, limit, page int) ([]*models.Message, error) {
	var messages []*models.Message
	offset := (page - 1) * limit
	query := `
		SELECT id, sender_id, receiver_id, content, created_at, is_read, type
		FROM private_messages
		WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
		ORDER BY created_at DESC
		LIMIT ? OFFSET ?`

	rows, err := db.Query(query, UserID1, UserID2, UserID2, UserID1, limit, offset)
	if err != nil {
		return nil, err
	}

	for rows.Next() {
		message := &models.Message{}
		err := rows.Scan(&message.ID, &message.SenderID,
			&message.ReceiverID, &message.Content,
			&message.CreatedAt, &message.IsRead, &message.Type)
		if err != nil {
			return nil, err
		}

		messages = append(messages, message)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return messages, nil
}

func MarkMessageAsRead(db *sql.DB, messageID int) error {
	query := `UPDATE private_messages SET is_read = TRUE WHERE id = ?`
	_, err := db.Exec(query, messageID)
	return err
}

func MarkMessagesAsReadBySender(db *sql.DB, receiverID, senderID int) error {
	query := `UPDATE private_messages SET is_read = TRUE 
              WHERE receiver_id = ? AND sender_id = ? AND is_read = FALSE`
	_, err := db.Exec(query, receiverID, senderID)
	return err
}

func GetUnreadMessages(db *sql.DB, userID int) ([]*models.Message, error) {
	var messages []*models.Message
	query := `
		SELECT id, sender_id, receiver_id, content, created_at, is_read, type
	 	FROM private_messages WHERE receiver_id = ? AND is_read = FALSE`

	rows, err := db.Query(query, userID)
	if err != nil {
		return nil, err
	}

	for rows.Next() {
		message := &models.Message{}
		err := rows.Scan(&message.ID, &message.SenderID,
			&message.ReceiverID, &message.Content,
			&message.CreatedAt, &message.IsRead, &message.Type)
		if err != nil {
			return nil, err
		}

		messages = append(messages, message)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return messages, nil
}

func DeleteMessage(db *sql.DB, messageID int) error {
	query := `DELETE FROM private_messages WHERE id = ?`
	_, err := db.Exec(query, messageID)
	return err
}

func GetUnreadMessagesCount(db *sql.DB, userID int) (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM private_messages WHERE receiver_id = ? AND is_read = FALSE`
	err := db.QueryRow(query, userID).Scan(&count)
	if err != nil {
		return 0, err
	}

	return count, nil
}

func GetTotalMessageCount(db *sql.DB, userID, otherUserID int) (int, error) {
	query := `
        SELECT COUNT(*) FROM private_messages
        WHERE (sender_id = ? AND receiver_id = ?) 
        OR (sender_id = ? AND receiver_id = ?)
    `

	var count int
	err := db.QueryRow(query, userID, otherUserID, otherUserID, userID).Scan(&count)
	if err != nil {
		return 0, err
	}

	return count, nil
}
