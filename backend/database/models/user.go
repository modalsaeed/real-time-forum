package models

import "time"

type User struct {
	ID           int       `json:"id"`
	Username     string    `json:"username"`
	FirstName    string    `json:"first_name"`
	LastName     string    `json:"last_name"`
	Gender       string    `json:"gender"`
	Birthdate    time.Time `json:"birthdate"`
	Age          int       `json:"age"`
	PasswordHash string    `json:"password_hash"`
	JoinDate     time.Time `json:"join_date"`
	ImagePath    string    `json:"image_path"`
	Email        string    `json:"email"`
}

type UserStatus struct {
	User   *User  `json:"user"`
	Status string `json:"status"` // "online" or "offline"
}
