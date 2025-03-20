package main

import (
	"log"
	"net/http"
	"os"
	"os/signal"
	"real-time-forum/backend/database"
	"real-time-forum/backend/routes"
	"real-time-forum/backend/utils"
	"syscall"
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

	go utils.RunHub()

	// Add session cleanup on server shutdown
	c := make(chan os.Signal, 1)
	signal.Notify(c, os.Interrupt, syscall.SIGTERM)

	// Start server in a goroutine so it doesn't block
	server := &http.Server{
		Addr:    ":8080",
		Handler: mux,
	}

	go func() {
		log.Println("Starting Server...")
		log.Println("Listening on port 8080...")
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server failed to start: %v", err)
		}
	}()

	// Block until we receive a signal
	<-c
	log.Println("Server shutting down, cleaning up sessions...")

	// Perform cleanup
	if err := database.CleanupAllSessions(db); err != nil {
		log.Printf("Error cleaning up sessions: %v", err)
	} else {
		log.Println("Sessions cleaned up successfully")
	}

	// Exit gracefully
	os.Exit(0)

}
