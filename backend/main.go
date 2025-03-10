package main

import (
	"log"
	"net/http"
	"real-time-forum/backend/database"
	"real-time-forum/backend/routes"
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

	mux := routes.SetupRoutes(db)
	http.Handle("/", http.FileServer(http.Dir("./frontend")))
	log.Println("Starting Server...")
	log.Println("Listening on port 8080...")
	err = http.ListenAndServe(":8080", mux)
	if err != nil {
		log.Fatal("Server failed to start: ", err)
	}

}
