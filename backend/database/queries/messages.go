package queries

import (
	"database/sql"

	"real-time-forum/backend/database/models"
)

func CreateMessage(db *sql.DB, senderID, receiverID int, content, messageType string) (int, error) {
	query := `INSERT INTO messages (sender_id, receiver_id, content, type) VALUES (?,?,?,?)`
	result, err := db.Exec(query, senderID, receiverID, content, messageType)
	if err != nil {
		return 0, err
	}

	id, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}

	return int(id), nil
}

func GetMessages(db *sql.DB, UserID1, UserID2, limit, offset int) ([]*models.Message, error) {
	var messages []*models.Message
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
