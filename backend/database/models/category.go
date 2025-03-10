package models

type Category struct {
	ID          int    `json:"id"`
	Name        string `json:"name"`
	ImagePath   string `json:"image_path"`
	Description string `json:"description"`
}
