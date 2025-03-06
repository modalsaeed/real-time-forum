package main

import (
	"log"
	"real-time-forum/backend/database"
)

func main() {
	dbFile := "backend/database/database.db"

	db, err := database.Connect(dbFile)
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}
	defer db.Close()

	err = database.InitializeDB(db, "backend/database/schema.sql")
	if err != nil {
		log.Fatal("Failed to initialize database schema:", err)
	}
}
