package models

import "time"

type Post struct {
	ID             int       `json:"id"`
	Title          string    `json:"title"`
	Content        string    `json:"content"`
	UserID         int       `json:"user_id"`
	CreatedAt      time.Time `json:"created_at"`
	Likes          int
	Dislikes       int
	Comments       int
	CategoriesIDs  []int
	Categories     []*Category
	UserLikeStatus int `json:"userLikeStatus"`
}
