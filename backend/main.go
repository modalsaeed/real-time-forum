package main

import (
	"log"
	"real-time-forum/backend/database"
)

func main() {
	dbFile := "backend/database/database.db"
	schemaFile := "backend/database/schema.sql"
	err := database.InitializeDB(dbFile, schemaFile)
	if err != nil {
		log.Fatal("Failed to initialize database schema:", err)
	}
	defer database.CloseDB()

}
