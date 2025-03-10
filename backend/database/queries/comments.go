package queries

import (
	"database/sql"

	"real-time-forum/backend/database/models"
)

func CreateComment(db *sql.DB, comment models.Comment) error {
	if comment.ParentCommentID != 0 {
		query := `INSERT INTO comments (post_id, user_id, content, parent_comment_id) VALUES (?,?,?,?)`
		_, err := db.Exec(query, comment.PostID, comment.UserID, comment.Content, comment.ParentCommentID)
		return err
	} else {
		query := `INSERT INTO comments (post_id, user_id, content) VALUES (?,?,?)`
		_, err := db.Exec(query, comment.PostID, comment.UserID, comment.Content)
		return err
	}
}
