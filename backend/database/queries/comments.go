package queries

import (
	"database/sql"
	"real-time-forum/backend/database"
	"real-time-forum/backend/database/models"
	"sort"
)

func CreateComment(db *sql.DB, comment models.Comment) error {
	return database.ExecuteWithRetry0(db, 3, func() error {
		if comment.ParentCommentID != nil {
			query := `INSERT INTO comments (post_id, user_id, content, parent_comment_id) VALUES (?,?,?,?)`
			_, err := db.Exec(query, comment.PostID, comment.UserID, comment.Content, comment.ParentCommentID)
			return err
		} else {
			query := `INSERT INTO comments (post_id, user_id, content) VALUES (?,?,?)`
			_, err := db.Exec(query, comment.PostID, comment.UserID, comment.Content)
			return err
		}
	})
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
	LIMIT ?`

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

func GetCommentReplies(db *sql.DB, parentCommentID int, queryParameters models.UrlParameters) ([]*models.Comment, error) {
	var replies []*models.Comment
	offset := (queryParameters.Page - 1) * queryParameters.Limit

	query := `
		SELECT c.*,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = 1) AS likes,
			(SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = c.id AND status = -1) AS dislikes,
			(SELECT COUNT(*) FROM comments c2 WHERE c2.parent_comment_id = c.id) AS reply_count
		FROM comments c
		WHERE c.parent_comment_id = ?
		ORDER BY c.created_at ASC
		LIMIT ? OFFSET ?`

	rows, err := db.Query(query, parentCommentID, queryParameters.Limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		reply := &models.Comment{}
		err = rows.Scan(&reply.ID, &reply.PostID,
			&reply.UserID, &reply.Content,
			&reply.CreatedAt, &reply.ParentCommentID,
			&reply.Likes, &reply.Dislikes, &reply.ReplyCount)
		if err != nil {
			return nil, err
		}
		replies = append(replies, reply)
	}

	return replies, nil
}

func UpdateComment(db *sql.DB, commentID int, content string) error {
	query := `UPDATE comments SET content = ? WHERE id = ?`
	_, err := db.Exec(query, content, commentID)
	return err
}

func DeleteComment(db *sql.DB, commentID int) error {
	query := `DELETE FROM comments WHERE id = ?`
	_, err := db.Exec(query, commentID)
	return err
}

func GetCommentLikeStatus(db *sql.DB, commentID, userID int) (int, error) {
	var status int
	query := `SELECT status FROM comment_likes_dislikes WHERE comment_id = ? AND user_id = ?`

	err := db.QueryRow(query, commentID, userID).Scan(&status)
	if err != nil {
		if err == sql.ErrNoRows {
			return 0, nil
		}
		return 0, err
	}

	return status, nil
}

func UpdateCommentLikeStatus(db *sql.DB, commentID, userID, status int) error {
	query := `UPDATE comment_likes_dislikes SET status = ? WHERE comment_id = ? AND user_id = ?`
	_, err := db.Exec(query, status, commentID, userID)
	return err
}

func LikeComment(db *sql.DB, commentID, userID int) error {
	status, err := GetCommentLikeStatus(db, commentID, userID)
	if err != nil {
		return err
	}

	switch status {
	case 0:
		query := ` INSERT INTO comment_likes_dislikes (comment_id, user_id,status) VALUES (?,?,?)`
		_, err := db.Exec(query, commentID, userID, 1)
		return err
	case -1:
		err := UpdateCommentLikeStatus(db, commentID, userID, 1)
		return err
	default:
		return nil
	}

}

func DislikeComment(db *sql.DB, commentID, userID int) error {
	status, err := GetCommentLikeStatus(db, commentID, userID)
	if err != nil {
		return err
	}

	switch status {
	case 0:
		query := ` INSERT INTO comment_likes_dislikes (comment_id, user_id,status) VALUES (?,?,?)`
		_, err := db.Exec(query, commentID, userID, -1)
		return err
	case 1:
		err := UpdateCommentLikeStatus(db, commentID, userID, -1)
		return err
	default:
		return nil
	}
}

func DeleteCommentLike(db *sql.DB, commentID, userID int) error {
	query := `DELETE FROM comment_likes_dislikes WHERE comment_id = ? AND user_id = ?`
	_, err := db.Exec(query, commentID, userID)
	return err
}

func GetCommentsCount(db *sql.DB, postID int) (int, error) {
	var totalComments int

	query := `
        SELECT COUNT(*)
        FROM comments
        WHERE post_id = ? AND parent_comment_id IS NULL
    `

	err := db.QueryRow(query, postID).Scan(&totalComments)
	if err != nil {
		return 0, err
	}

	return totalComments, nil
}

func GetCommentLikesCount(db *sql.DB, commentID int) (int, int, error) {
	var likes, dislikes int

	// Get likes count
	likesQuery := `SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = ? AND status = 1`
	err := db.QueryRow(likesQuery, commentID).Scan(&likes)
	if err != nil {
		return 0, 0, err
	}

	// Get dislikes count
	dislikesQuery := `SELECT COUNT(*) FROM comment_likes_dislikes WHERE comment_id = ? AND status = -1`
	err = db.QueryRow(dislikesQuery, commentID).Scan(&dislikes)
	if err != nil {
		return 0, 0, err
	}

	return likes, dislikes, nil
}
