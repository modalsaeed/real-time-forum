package queries

import (
	"database/sql"
	"real-time-forum/backend/database"
	"real-time-forum/backend/database/models"
	"time"

	"github.com/google/uuid"
)

func CreateSession(db *sql.DB, userID int, websocketID string) (*models.Session, error) {
	var session *models.Session

	err := database.ExecuteWithRetry0(db, 3, func() error {
		err := DeleteSessionsByUserID(db, userID)
		if err != nil {
			return err
		}

		sessionID := uuid.New().String()
		expiresAt := time.Now().Add(24 * time.Hour)

		query := `INSERT INTO sessions (id,user_id,websocket_id,expires_at) VALUES (?,?,?,?)`
		_, err = db.Exec(query, sessionID, userID, websocketID, expiresAt)

		if err != nil {
			return err
		}

		session = &models.Session{
			ID:           sessionID,
			UserID:       userID,
			WebsocketID:  websocketID,
			LastActivity: time.Now(),
			ExpiresAt:    expiresAt,
		}

		return nil
	})

	if err != nil {
		return nil, err
	}

	return session, nil
}

func ValidateSession(db *sql.DB, sessionID string) (*models.Session, error) {
	var session models.Session

	query := `SELECT id, user_id, websocket_id, last_activity, expires_at FROM sessions WHERE id = ?`
	row := db.QueryRow(query, sessionID)

	err := row.Scan(&session.ID, &session.UserID, &session.WebsocketID, &session.LastActivity, &session.ExpiresAt)
	if err != nil {
		return nil, err
	}

	_, err = db.Exec(`UPDATE sessions SET last_activity = CURRENT_TIMESTAMP WHERE id = ?`, sessionID)
	if err != nil {
		return nil, err
	}

	session.LastActivity = time.Now()
	return &session, nil

}

func UpdateSessionWebSocket(db *sql.DB, sessionID string, websocketID string) error {
	_, err := db.Exec(`UPDATE sessions SET websocket_id = ? WHERE id = ?`, websocketID, sessionID)
	return err

}

func GetWebSocketsByUserID(db *sql.DB, userID int) (string, error) {
	var websocket string
	query := `SELECT websocket_id FROM sessions WHERE user_id = ?`

	row := db.QueryRow(query, userID)
	err := row.Scan(&websocket)
	if err != nil {
		return "", err
	}

	return websocket, nil
}

func DeleteSession(db *sql.DB, sessionID string) error {
	_, err := db.Exec(`DELETE FROM sessions WHERE id = ?`, sessionID)
	return err
}

func DeleteSessionsByUserID(db *sql.DB, userID int) error {
	_, err := db.Exec(`DELETE FROM sessions WHERE user_id = ?`, userID)
	return err
}
