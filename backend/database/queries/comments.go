package queries

import (
	"database/sql"
	"real-time-forum/backend/database/models"
	"sort"
)

func CreateComment(db *sql.DB, comment models.Comment) error {
	if comment.ParentCommentID != nil {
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
	offset := (queryParameters.Page - 1) * queryParameters.Limit

	query := `
	WITH FirstLevel AS (
		SELECT c.*,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = 1) AS likes,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = -1) AS dislikes,
			(SELECT COUNT(*) FROM comments c2 WHERE c2.parent_comment_id = c.id) AS reply_count
		FROM comments c
		WHERE c.post_id = ? AND c.parent_comment_id IS NULL
		ORDER BY c.created_at ASC
		LIMIT ? OFFSET ?
	)
	
	SELECT f.*,
		r.id AS reply_id, r.content AS reply_content, r.user_id AS reply_user_id,
		r.created_at AS reply_created_at, r.parent_comment_id AS reply_parent_id,
		(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = r.id AND status = 1) AS reply_likes,
		(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = r.id AND status = -1) AS reply_dislikes,
		(SELECT COUNT(*) FROM comments c3 WHERE c3.parent_comment_id = r.id) AS next_reply_count
	FROM FirstLevel f
	LEFT JOIN (
		SELECT r.* 
		FROM comments r
		WHERE r.parent_comment_id IS NOT NULL
		ORDER BY r.created_at ASC
		LIMIT ?  
	) r ON r.parent_comment_id = f.id
	ORDER BY f.created_at ASC, r.created_at ASC
	LIMIT ?;`

	rows, err := db.Query(query, postID, queryParameters.Limit, offset, queryParameters.ReplyLimit, queryParameters.Limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	commentsMap := make(map[int]*models.Comment)

	for rows.Next() {
		comment := &models.Comment{}
		reply := &models.Comment{}
		err := rows.Scan(&comment.ID, &comment.PostID, &comment.UserID,
			&comment.Content, &comment.CreatedAt,
			&comment.ParentCommentID, &comment.Likes,
			&comment.Dislikes, &comment.ReplyCount,
			&reply.ID, &reply.Content, &reply.UserID,
			&reply.CreatedAt, &reply.ParentCommentID,
			&reply.Likes, &reply.Dislikes, &reply.ReplyCount)
		if err != nil {
			return nil, err
		}

		if _, exists := commentsMap[*comment.ID]; !exists {
			commentsMap[*comment.ID] = comment
		}

		if reply.ID != nil {
			commentsMap[*comment.ID].Replies = append(commentsMap[*comment.ID].Replies, reply)
		}

	}

	for _, comment := range commentsMap {
		comments = append(comments, comment)
	}

	sort.Slice(comments, func(i, j int) bool {
		return comments[i].CreatedAt.Before(*comments[j].CreatedAt)
	})

	return comments, nil
}
