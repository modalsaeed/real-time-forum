package queries

import (
	"database/sql"
	"real-time-forum/backend/database/models"
)

func CreatePost(db *sql.DB, post models.Post) error {
	query := "INSERT INTO posts (title, content, user_id) VALUES (?,?,?)"
	result, err := db.Exec(query, post.Title, post.Content, post.UserID)
	if err != nil {
		return err
	}

	postID, err := result.LastInsertId()
	if err != nil {
		return err
	}
	err = AssignCategoriesToPost(db, int(postID), post.Categories)
	if err != nil {
		return err
	}

	return nil
}

func DeletePost(db *sql.DB, postID int) error {
	query := `DELETE FROM posts WHERE id = ?`
	_, err := db.Exec(query, postID)
	return err
}

func UpdatePost(db *sql.DB, postID int, post models.Post) error {
	query := `UPDATE posts SET title =?, content = ? WHERE id = ?`
	_, err := db.Exec(query, post.Title, post.Content, postID)
	return err
}

func LikePost(db *sql.DB, postID, userID int) error {
	status, err := GetPostLikeStatus(db, postID, userID)
	if err != nil {
		return err
	}

	switch status {
	case 0:
		query := ` INSERT INTO post_likes_dislikes (post_id, user_id,status) VALUES (?,?,?)`
		_, err := db.Exec(query, postID, userID, 1)
		return err
	case -1:
		err := UpdatePostLikeStatus(db, postID, userID, 1)
		return err
	default:
		return nil
	}

}

func DislikePost(db *sql.DB, postID, userID int) error {
	status, err := GetPostLikeStatus(db, postID, userID)
	if err != nil {
		return err
	}

	switch status {
	case 0:
		query := ` INSERT INTO post_likes_dislikes (post_id, user_id,status) VALUES (?,?,?)`
		_, err := db.Exec(query, postID, userID, -1)
		return err
	case 1:
		err := UpdatePostLikeStatus(db, postID, userID, -1)
		return err
	default:
		return nil
	}
}

func DeletePostLike(db *sql.DB, postID, userID int) error {
	query := `DELETE FROM post_likes_dislikes WHERE post_id = ? AND user_id = ?`
	_, err := db.Exec(query, postID, userID)
	return err
}

func GetPostLikeStatus(db *sql.DB, postID, userID int) (int, error) {
	var status int
	query := `SELECT status FROM post_likes_dislikes WHERE post_id = ? AND user_id = ?`

	err := db.QueryRow(query, postID, userID).Scan(&status)
	if err != nil {
		if err == sql.ErrNoRows {
			return 0, nil
		}
		return 0, err
	}

	return status, nil
}

func UpdatePostLikeStatus(db *sql.DB, postID, userID, status int) error {
	query := `UPDATE post_likes_dislikes SET status = ? WHERE post_id = ? AND user_id = ?`
	_, err := db.Exec(query, status, postID, userID)
	return err
}

func GetPostLikesCount(db *sql.DB, postID int) (int, error) {
	var likesCount int
	query := `SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = ? AND status = ?`

	err := db.QueryRow(query, postID, 1).Scan(&likesCount)
	if err != nil {
		if err == sql.ErrNoRows {
			return 0, nil
		}
		return 0, err
	}

	return likesCount, nil
}

func GetPostDislikesCount(db *sql.DB, postID int) (int, error) {
	var dislikesCount int
	query := `SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = ? AND status = ?`

	err := db.QueryRow(query, postID, -1).Scan(&dislikesCount)
	if err != nil {
		if err == sql.ErrNoRows {
			return 0, nil
		}
		return 0, err
	}

	return dislikesCount, nil
}

func GetPost(db *sql.DB, postID int) (*models.Post, error) {
	query := `SELECT id, title, content, user_id, created_at FROM posts WHERE id = ?`
	var post models.Post

	err := db.QueryRow(query, postID).Scan(&post.ID, &post.Title, &post.Content, &post.UserID, &post.CreatedAt)
	if err != nil {
		return nil, err
	}

	post.Likes, err = GetPostLikesCount(db, postID)
	if err != nil {
		return nil, err
	}

	post.Dislikes, err = GetPostDislikesCount(db, postID)
	if err != nil {
		return nil, err
	}

	post.Categories, err = GetPostCategories(db, post.ID)
	if err != nil {
		return nil, err
	}

	return &post, nil
}

func GetAllPosts(db *sql.DB, page, limit int) ([]*models.Post, error) {
	var posts []*models.Post

	offset := (page - 1) * limit

	query := `SELECT id, title, content, user_id, created_at FROM posts ORDER BY created_at DESC LIMIT ? OFFSET ?`
	rows, err := db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		post := &models.Post{}
		err = rows.Scan(&post.ID, &post.Title, &post.Content, &post.UserID, &post.CreatedAt)
		if err != nil {
			return nil, err
		}
		post.Likes, err = GetPostLikesCount(db, post.ID)
		if err != nil {
			return nil, err
		}

		post.Dislikes, err = GetPostDislikesCount(db, post.ID)
		if err != nil {
			return nil, err
		}

		post.Categories, err = GetPostCategories(db, post.ID)
		if err != nil {
			return nil, err
		}

		posts = append(posts, post)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return posts, nil
}

func AssignCategoriesToPost(db *sql.DB, postID int, categoryIDs []int) error {
	query := `INSERT INTO post_categories (post_id, category_id) VALUES (?,?)`
	for _, categoryID := range categoryIDs {
		_, err := db.Exec(query, postID, categoryID)
		if err != nil {
			return err
		}
	}
	return nil
}

func GetPostCategories(db *sql.DB, postID int) ([]int, error) {
	var categoryIDs []int

	query := `SELECT category_id FROM post_categories WHERE post_id = ?`
	rows, err := db.Query(query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var categoryID int
		if err := rows.Scan(&categoryID); err != nil {
			return nil, err
		}
		categoryIDs = append(categoryIDs, categoryID)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return categoryIDs, nil
}
