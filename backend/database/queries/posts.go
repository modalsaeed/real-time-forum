package queries

import (
	"database/sql"
	"fmt"
	"log"
	"strings"

	"real-time-forum/backend/database"
	"real-time-forum/backend/database/models"
)

func CreatePost(db *sql.DB, post models.Post) error {
	return database.ExecuteWithRetry0(db, 3, func() error {
		query := "INSERT INTO posts (title, content, user_id) VALUES (?,?,?)"
		result, err := db.Exec(query, post.Title, post.Content, post.UserID)
		if err != nil {
			return err
		}

		postID, err := result.LastInsertId()
		if err != nil {
			return err
		}

		for _, categoryID := range post.CategoriesIDs {
			exists, err := CheckCategory(db, categoryID)
			if err != nil {
				return err
			}
			if !exists {
				return fmt.Errorf("Category with id %d does not exist", categoryID)
			}
		}
		err = AssignCategoriesToPost(db, int(postID), post.CategoriesIDs)
		if err != nil {
			return err
		}

		return nil
	})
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
	return database.ExecuteWithRetry0(db, 3, func() error {
		query := `UPDATE post_likes_dislikes SET status = ? WHERE post_id = ? AND user_id = ?`
		_, err := db.Exec(query, status, postID, userID)
		return err
	})
}

func GetPost(db *sql.DB, postID int) (*models.Post, error) {
	query := `SELECT id, title, content, user_id, created_at,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = 1) AS likes,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = -1) AS dislikes,
				(SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments
			 FROM posts p 
			 WHERE id = ?`
	var post models.Post

	err := db.QueryRow(query, postID).Scan(&post.ID, &post.Title, &post.Content, &post.UserID, &post.CreatedAt, &post.Likes, &post.Dislikes, &post.Comments)
	if err != nil {
		return nil, err
	}

	post.CategoriesIDs, err = GetPostCategoriesIDs(db, post.ID)
	if err != nil {
		return nil, err
	}

	post.Categories, err = GetCategoriesByIDs(db, post.CategoriesIDs)
	if err != nil {
		return nil, err
	}

	return &post, nil
}

func GetAllPosts(db *sql.DB, queryParameters models.UrlParameters) ([]*models.Post, error) {
	return database.ExecuteWithRetry(db, 3, func() ([]*models.Post, error) {
		var posts []*models.Post
		var query string
		var sortQuery string
		var searchQuery string
		var params []interface{}
		offset := (queryParameters.Page - 1) * queryParameters.Limit

		switch queryParameters.Sort {
		case "latest":
			sortQuery = `created_at DESC`
		case "top":
			sortQuery = `((likes-dislikes) * 3 + comments * 2) / ((strftime('%s', 'now') - strftime('%s', p.created_at)) / 3600 + 1) DESC`
		}

		if queryParameters.Search != "" {
			if len(queryParameters.Filter) > 0 {
				searchQuery = fmt.Sprintf(`AND (p.title LIKE "%s")`, "%"+queryParameters.Search+"%")
			} else {
				searchQuery = fmt.Sprintf(`WHERE p.title LIKE "%s"`, "%"+queryParameters.Search+"%")
			}
		} else {
			searchQuery = ""
		}

		if len(queryParameters.Filter) > 0 {
			categoryPlaceholders := strings.Repeat("?,", len(queryParameters.Filter)-1) + "?"

			query = fmt.Sprintf(`
			SELECT p.id, p.title, p.content, p.user_id, p.created_at,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = 1) AS likes,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = -1) AS dislikes,
				(SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments
			FROM posts p
			JOIN post_categories pc ON p.id = pc.post_id
			WHERE pc.category_id IN (%s)
			GROUP BY p.id
			HAVING COUNT(DISTINCT pc.category_id) = ?
			%s
			ORDER BY %s
			LIMIT ? OFFSET ?`, categoryPlaceholders, searchQuery, sortQuery)

			for _, categoryID := range queryParameters.Filter {
				params = append(params, categoryID)
			}

			params = append(params, len(queryParameters.Filter), queryParameters.Limit, offset)
		} else {
			query = fmt.Sprintf(`
			SELECT p.id, p.title, p.content, p.user_id, p.created_at,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = 1) AS likes,
				(SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = p.id AND status = -1) AS dislikes,
				(SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments
			FROM posts p
			%s
			ORDER BY %s
			LIMIT ? OFFSET ?`, searchQuery, sortQuery)

			params = append(params, queryParameters.Limit, offset)
		}

		rows, err := db.Query(query, params...)
		if err != nil {
			return nil, err
		}
		defer rows.Close()

		for rows.Next() {
			post := &models.Post{}
			err = rows.Scan(&post.ID, &post.Title, &post.Content, &post.UserID, &post.CreatedAt, &post.Likes, &post.Dislikes, &post.Comments)
			if err != nil {
				log.Printf("Error scanning post: %v", err)
				return nil, err
			}

			post.CategoriesIDs, err = GetPostCategoriesIDs(db, post.ID)
			if err != nil {
				log.Printf("Error getting post categoriesIDs: %v", err)
				return nil, err
			}

			post.Categories, err = GetCategoriesByIDs(db, post.CategoriesIDs)
			if err != nil {
				log.Printf("Error getting post categories: %v", err)
				return nil, err
			}

			posts = append(posts, post)
		}

		if err := rows.Err(); err != nil {
			return nil, err
		}

		return posts, nil
	})
}

func AssignCategoriesToPost(db *sql.DB, postID int, categoryIDs []int) error {
	return database.ExecuteWithRetry0(db, 3, func() error {
		for _, categoryID := range categoryIDs {
			query := `INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)`
			_, err := db.Exec(query, postID, categoryID)
			if err != nil {
				return err
			}
		}
		return nil
	})
}

func GetPostCategoriesIDs(db *sql.DB, postID int) ([]int, error) {
	return database.ExecuteWithRetry(db, 3, func() ([]int, error) {
		var categoriesIDs []int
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
			categoriesIDs = append(categoriesIDs, categoryID)
		}

		if err := rows.Err(); err != nil {
			return nil, err
		}

		return categoriesIDs, nil
	})
}

func GetPostsCount(db *sql.DB, queryParameters models.UrlParameters) (int, error) {
	var query string
	var searchQuery string
	var params []interface{}
	var totalPosts int

	if queryParameters.Search != "" {
		if len(queryParameters.Filter) > 0 {
			searchQuery = fmt.Sprintf(`AND (p.title LIKE "%s")`, "%"+queryParameters.Search+"%")
		} else {
			searchQuery = fmt.Sprintf(`WHERE p.title LIKE "%s"`, "%"+queryParameters.Search+"%")
		}
	} else {
		searchQuery = ""
	}

	if len(queryParameters.Filter) > 0 {
		categoryPlaceholders := strings.Repeat("?,", len(queryParameters.Filter)-1) + "?"

		query = fmt.Sprintf(`
            SELECT COUNT(DISTINCT p.id)
            FROM posts p
            JOIN post_categories pc ON p.id = pc.post_id
            WHERE pc.category_id IN (%s)
            %s`, categoryPlaceholders, searchQuery)

		for _, categoryID := range queryParameters.Filter {
			params = append(params, categoryID)
		}
	} else {
		query = fmt.Sprintf(`
            SELECT COUNT(p.id)
            FROM posts p
            %s`, searchQuery)
	}

	err := db.QueryRow(query, params...).Scan(&totalPosts)
	if err != nil {
		return 0, err
	}

	return totalPosts, nil
}

func GetPostLikesCount(db *sql.DB, postID int) (int, int, error) {
	var likes, dislikes int

	// Get likes count
	likesQuery := `SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = ? AND status = 1`
	err := db.QueryRow(likesQuery, postID).Scan(&likes)
	if err != nil {
		return 0, 0, err
	}

	// Get dislikes count
	dislikesQuery := `SELECT COUNT(*) FROM post_likes_dislikes WHERE post_id = ? AND status = -1`
	err = db.QueryRow(dislikesQuery, postID).Scan(&dislikes)
	if err != nil {
		return 0, 0, err
	}

	return likes, dislikes, nil
}
