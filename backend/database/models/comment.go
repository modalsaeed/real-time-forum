package models

import "time"

type Comment struct {
	ID              *int       `json:"id"`
	PostID          *int       `json:"post_id"`
	UserID          *int       `json:"user_id"`
	Content         *string    `json:"content"`
	CreatedAt       *time.Time `json:"created_at"`
	ParentCommentID *int       `json:"parent_comment_id"`
	Likes           *int
	Dislikes        *int
	ReplyCount      *int
	Replies         []*Comment
	UserLikeStatus  int `json:"userLikeStatus"`
}
