package models

type UrlParameters struct {
	Page       int
	Limit      int
	Sort       string
	Filter     []int
	Search     string
	ReplyLimit int
}
