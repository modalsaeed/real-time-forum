package queries

import (
	"database/sql"
	"fmt"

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

func GetFirstLevelComments(db *sql.DB, postID int, queryParameters models.UrlParameters) ([]*models.Comment, error) {
	var comments []*models.Comment
	var sortQuery string
	offset := (queryParameters.Page - 1) * queryParameters.Limit

	switch queryParameters.Sort {
	case "latest":
		sortQuery = `created_at DESC`
	case "top":
		sortQuery = `((likes-dislikes) * 3 + comments * 2) / ((strftime('%s', 'now') - strftime('%s', p.created_at)) / 3600 + 1) DESC`
	}

	query := fmt.Sprintf(`
		SELECT c.id, c.post_id, c.user_id, c.content, c.created_at, c.parent_comment_id,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = 1) AS likes,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = -1) AS dislikes,
			(SELECT COUNT(*) FROM comments WHERE parent_comment_id = c.id) AS comments
			FROM comments c
			WHERE c.post_id = ? AND c.parent_comment_id IS NULL
			ORDER BY %s
			LIMIT ? OFFSET ?`, sortQuery)

	rows, err := db.Query(query, queryParameters.Limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		comment := &models.Comment{}
		err := rows.Scan(&comment.ID, &comment.PostID, &comment.UserID, &comment.Content, &comment.ParentCommentID, &comment.Likes, &comment.Dislikes)
		if err != nil {
			return nil, err
		}

		comments = append(comments, comment)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return comments, nil
}
